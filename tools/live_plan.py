#!/usr/bin/env python3
"""Live planning run: "Plan & build" on the running gateway, with the model pinned before anything is sent.

``tools/live_smoke.py`` proves every door except the one that matters most for a new user: handing a
project to a real Hermes agent session and getting a stored, validated plan back. That step starts a model,
so the smoke test never takes it. This tool does — but only on a model you name:

    project_create -> project_plan_start (the brief) -> session.create on the named model
    -> prompt.submit -> project_plan_record -> wait for the turn -> the project holds a validated plan

It is the pane's own sequence (``desktop/src/planRun.ts``) with one difference: the session is created with
``--model``/``--provider`` (``session.create`` takes both, ``tui_gateway/contracts/sessions.py``), and the
tool checks the session reports exactly that model before the brief is submitted. If it does not, nothing
is submitted and the run is recorded as failed — the profile's own model, which may be a paid one, is never
used by accident.

What it leaves behind, on purpose, so the person can look at it in the Orchestrator tab: the project, its
plan, the planning run and the Hermes session (its id is printed). Under the default autonomy mode
("manual") the brief tells the agent to plan only — no task is started and nothing reaches the Kanban
board; the tool checks that too.

Credential rule, as in live_smoke: tickets are single-use and go into the WebSocket subprotocol list or
one request header only; this script never prints them.

Usage:
    python3 tools/live_plan.py --home ~/.hermes --model nvfp4-nvfp4 --provider strata-local \\
        --name "Release notes" --goal "Write release notes for 0.5 from CHANGELOG.md"
Exit code 0 only when every step matched its expectation.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
from live_smoke import PLUGIN, MiniWebSocket, Report, attach, why  # noqa: E402

#: The agent tools a planning turn is expected to reach for (backend/orchestrator/version.py TOOL_*).
ORCHESTRATOR_TOOL_PREFIX = "orchestrator_"


class Gateway:
    """JSON-RPC on one socket: plugin verbs and the host's own methods, with the event frames kept."""

    def __init__(self, ws: Any) -> None:
        self.ws = ws
        self.next_id = 0
        self.events: list[dict[str, Any]] = []

    async def raw(self, method: str, params: dict[str, Any] | None = None, timeout: float = 60) -> dict[str, Any]:
        self.next_id += 1
        call_id = self.next_id
        await self.ws.send(json.dumps({"jsonrpc": "2.0", "id": call_id, "method": method, "params": params or {}}))
        while True:
            frame = json.loads(await asyncio.wait_for(self.ws.recv(), timeout=timeout))
            if frame.get("id") == call_id:
                if "error" in frame:
                    return {"ok": False, "rpc_error": frame["error"]}
                result = frame.get("result")
                return result if isinstance(result, dict) else {"value": result}
            if "id" not in frame:
                self.events.append(frame)

    async def plugin(self, verb: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        return await self.raw(f"plugin.{PLUGIN}.{verb}", params)

    async def next_event(self, timeout: float) -> dict[str, Any] | None:
        if self.events:
            return self.events.pop(0)
        try:
            frame = json.loads(await asyncio.wait_for(self.ws.recv(), timeout=timeout))
        except asyncio.TimeoutError:
            return None
        return frame if "id" not in frame else None


def event_body(frame: dict[str, Any]) -> tuple[str, str, dict[str, Any]]:
    """(type, session_id, payload) of a gateway event frame, whichever envelope it arrives in."""
    inner = frame.get("params")
    params: dict[str, Any] = inner if isinstance(inner, dict) else frame
    kind = str(params.get("type") or frame.get("method") or "")
    raw_payload = params.get("payload")
    payload: dict[str, Any] = raw_payload if isinstance(raw_payload, dict) else {}
    return kind, str(params.get("session_id") or ""), payload


def profile_of(home: str) -> str:
    path = Path(home).expanduser().resolve()
    return path.name if path.parent.name == "profiles" else "default"


def http_get(origin: str, profile: str, route: str) -> dict[str, Any]:
    """One read of our REST route with a fresh native ticket (single-use, never printed)."""
    asked = json.dumps({"id": "1", "purpose": "native-http", "profile": profile}) + "\n"
    out = subprocess.run(["hermes", "gateway", "tickets", "--serve"], input=asked, capture_output=True,
                         text=True, timeout=60).stdout.strip().splitlines()
    ticket = json.loads(out[-1]).get("ticket", "") if out else ""
    request = urllib.request.Request(f"{origin}/api/plugins/{PLUGIN}/{route.lstrip('/')}",
                                     headers={"x-hermes-gateway-ticket": ticket})
    try:
        with urllib.request.urlopen(request, timeout=20) as answer:
            return json.loads(answer.read().decode())
    except urllib.error.HTTPError as exc:
        return {"ok": False, "error": f"HTTP {exc.code}: {exc.read().decode()[:200]}"}


async def run(args: argparse.Namespace) -> int:
    home = os.path.expanduser(args.home)
    endpoint = attach(home)
    origin = str(endpoint.get("endpoint", {}).get("api_origin") or "")
    profile = profile_of(home)
    report = Report()
    stamp = time.strftime("%Y%m%d-%H%M%S")

    ws = await MiniWebSocket.connect(endpoint["url"], endpoint["protocols"])
    gw = Gateway(ws)
    try:
        base = await gw.plugin("status")
        report.check("read status", base.get("ok") is True,
                     f"profile={profile} plugin_version={base.get('plugin_version')}")

        made = await gw.plugin("project_create", {"name": f"{args.name} ({stamp})", "goal": args.goal,
                                                  "confirmed": True})
        project_id = (made.get("effect") or {}).get("project_id")
        if not report.check("project_create", made.get("ok") is True and bool(project_id),
                            f"{project_id} — {why(made)}"):
            return 1

        start = await gw.plugin("project_plan_start", {"project_id": project_id, "confirmed": True})
        effect = start.get("effect") or {}
        run_id, brief = effect.get("run_id"), str(effect.get("brief") or "")
        if not report.check("project_plan_start", start.get("ok") is True and bool(run_id)
                            and str(project_id) in brief, f"run={run_id} brief_chars={len(brief)}"):
            return 1

        async def failed(detail: str) -> int:
            await gw.plugin("project_plan_record", {"run_id": run_id, "state": "failed", "detail": detail,
                                                    "confirmed": True})
            print(f"\nFAILED before the brief was handed over: {detail}")
            return 1

        # The model is fixed at creation (session.create takes model and provider; an incoherent pair is
        # refused before any state exists). request_id is the canonical create key, as in planRun.ts, so a
        # retried create for the same run returns the same session.
        created = await gw.raw("session.create", {"request_id": run_id, "model": args.model,
                                                  "provider": args.provider}, timeout=120)
        session_id = str(created.get("session_id") or "")
        if not report.check("session.create", bool(session_id), session_id or why(created)):
            return await failed(f"session.create: {why(created) or created}")

        raw_info = created.get("info")
        info: dict[str, Any] = raw_info if isinstance(raw_info, dict) else {}
        on_model, on_provider = str(info.get("model") or ""), str(info.get("provider") or "")
        if not report.check("session runs on the named model", on_model == args.model
                            and on_provider == args.provider,
                            f"model={on_model or '?'} provider={on_provider or '?'}"):
            return await failed(f"the session reports model {on_model!r} via {on_provider!r}, not "
                                f"{args.model!r} via {args.provider!r}; brief not submitted")

        submitted = await gw.raw("prompt.submit", {"session_id": session_id, "text": brief,
                                                   "submission_id": run_id}, timeout=120)
        if not report.check("prompt.submit", "rpc_error" not in submitted, json.dumps(submitted)[:150]):
            return await failed(f"prompt.submit: {why(submitted)}")

        noted = await gw.plugin("project_plan_record", {"run_id": run_id, "state": "submitted",
                                                        "session_id": session_id, "confirmed": True})
        report.check("project_plan_record submitted", noted.get("ok") is True, why(noted))

        # --- the agent's turn ------------------------------------------------------------------------
        print(f"\n… waiting for the planning agent (session {session_id}, up to {args.timeout}s)")
        deadline = time.monotonic() + args.timeout
        tools_called: list[str] = []
        workflow_ids: set[str] = set()
        final: dict[str, Any] | None = None
        last_beat = time.monotonic()
        while time.monotonic() < deadline:
            frame = await gw.next_event(timeout=min(15.0, max(1.0, deadline - time.monotonic())))
            if time.monotonic() - last_beat > 60:
                print(f"   … still working ({len(tools_called)} tool call(s) so far)")
                last_beat = time.monotonic()
            if frame is None:
                continue
            kind, sid, payload = event_body(frame)
            if sid and sid != session_id:
                continue
            if kind == "tool.start":
                name = str(payload.get("name") or "?")
                tools_called.append(name)
                print(f"   tool  {name}")
            elif kind == "tool.complete":
                result = payload.get("result")
                text = json.dumps(result) if not isinstance(result, str) else result
                for token in text.replace('"', " ").replace(",", " ").split():
                    if token.startswith("wf_"):
                        workflow_ids.add(token.strip("'.:;()[]{}"))
                print(f"   done  {payload.get('name')}: {str(payload.get('summary') or text)[:110]}")
            elif kind == "message.complete":
                final = payload
                break

        report.check("the agent finished its turn", final is not None,
                     f"status={(final or {}).get('status')}" if final else f"no message.complete in {args.timeout}s")
        if final:
            print("\n--- the agent's answer " + "-" * 60)
            print(str(final.get("text") or "")[:2500])
            print("-" * 83)
        report.check("the agent used the orchestrator tools",
                     any(t.startswith(ORCHESTRATOR_TOOL_PREFIX) for t in tools_called),
                     ", ".join(dict.fromkeys(tools_called)) or "no tool calls")

        # --- what the tab will show ------------------------------------------------------------------
        projects = http_get(origin, profile, "/projects")
        row = next((p for p in projects.get("projects", []) if p.get("project_id") == project_id), {})
        progress = row.get("progress") or {}
        linked = [str(w.get("workflow_id")) for w in (progress.get("workflows") or []) if isinstance(w, dict)]
        report.check("the project holds a plan", bool(linked),
                     f"workflows={linked} planned_tasks={progress.get('planned')} "
                     f"latest_run={(row.get('latest_run') or {}).get('state')}")
        planned_by_wf = {str(w.get("workflow_id")): w.get("planned") for w in (progress.get("workflows") or [])
                         if isinstance(w, dict)}
        for wid in linked:
            checked = await gw.plugin("validate_revision", {"workflow_id": wid})
            errors = checked.get("errors") or []
            report.check(f"plan {wid} validates", checked.get("ok") is True and not errors,
                         f"errors={len(errors)} warnings={len(checked.get('warnings') or [])}"
                         + (f" first={errors[0]}" if errors else ""))
            status = await gw.plugin("status", {"workflow_id": wid})
            wrow = next((w for w in status.get("workflows", []) if w.get("workflow_id") == wid), {})
            bound = wrow.get("bindings") or []
            report.check(f"plan {wid}: nothing started (manual)", len(bound) == 0,
                         f"bound_cards={len(bound)} mode={(wrow.get('policy') or {}).get('mode')} "
                         f"planned_tasks={planned_by_wf.get(wid)}")
        print(f"\nproject {project_id} · run {run_id} · session {session_id} (left in place to look at)")
    finally:
        await ws.close()

    print(f"\n{'OK' if report.failures == 0 else 'FAILED'}: {report.failures} failing step(s)")
    return 0 if report.failures == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--home", default=os.environ.get("HERMES_HOME", os.path.expanduser("~/.hermes")),
                        help="HERMES_HOME of the profile whose plugin and agent should be used")
    parser.add_argument("--model", required=True, help="model the planning session must run on")
    parser.add_argument("--provider", required=True, help="provider of that model, as configured in Hermes")
    parser.add_argument("--name", default="Live plan", help="project name (a time stamp is appended)")
    parser.add_argument("--goal", required=True, help="what the project should achieve, as a person writes it")
    parser.add_argument("--timeout", type=int, default=1200, help="seconds to wait for the agent's turn")
    return asyncio.run(run(parser.parse_args()))


if __name__ == "__main__":
    sys.exit(main())
