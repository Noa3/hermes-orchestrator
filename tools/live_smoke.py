#!/usr/bin/env python3
"""Real-host smoke test: drive the goal's user path through the gateway's own RPC door.

Unit tests prove the verbs against a scratch database. This proves the same verbs on the **running**
Hermes gateway, through the door the pane itself uses: a ticketed ``/api/ws`` connection speaking
JSON-RPC 2.0 (``hermes gateway attach`` mints the ticket; ``plugin.<id>.<verb>`` reaches our handlers).

The path, in the goal's order:

    create a project -> refuse it without a tick -> define a validated workflow -> validate it ->
    file it under the project -> set autonomy -> pause -> resume -> complete -> read it back ->
    delete the project (which must keep the workflow)

What it deliberately does NOT do: ``create_tasks``. That would put cards on the user's real Kanban
board, which is an external side effect a smoke test has no business causing. The restart/duplicate
guarantee for that verb is proven by ``tests/test_crash_recovery.py`` instead.

What it leaves behind: one completed workflow named ``live-smoke-<stamp>`` in this plugin's own database
(there is no workflow-delete door, by design — revisions are append-only). The project is deleted, and
the deletion is part of the proof.

Credential rule: the ticket is single-use, expires in 30 s, and is handed to the WebSocket subprotocol
list only. This script never prints it, nor the protocol list that embeds it.

Usage:
    python3 tools/live_smoke.py --home ~/.hermes/profiles/alpha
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
from typing import Any

PLUGIN = "hermes-orchestrator"

GRAPH = {
    "nodes": [
        {"id": "n1", "type": "task", "title": "Live smoke task"},
        {"id": "end", "type": "terminal", "title": "Done"},
    ],
    "edges": [{"source": "n1", "target": "end"}],
}


def attach(home: str) -> dict[str, Any]:
    proc = subprocess.run(["hermes", "gateway", "attach", "--json"], capture_output=True, text=True,
                          env={**os.environ, "HERMES_HOME": home}, timeout=60)
    if proc.returncode != 0:
        raise SystemExit(f"hermes gateway attach failed (exit {proc.returncode}); is the gateway running?")
    data = json.loads(proc.stdout)
    if data.get("state") != "ready":
        raise SystemExit(f"gateway not ready: {data.get('state')} / {data.get('reason_code')}")
    return data


class Rpc:
    def __init__(self, ws: Any) -> None:
        self.ws = ws
        self.next_id = 0

    async def call(self, verb: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        self.next_id += 1
        call_id = self.next_id
        await self.ws.send(json.dumps({"jsonrpc": "2.0", "id": call_id,
                                       "method": f"plugin.{PLUGIN}.{verb}", "params": params or {}}))
        while True:  # event frames (no id) interleave with replies; skip them
            frame = json.loads(await asyncio.wait_for(self.ws.recv(), timeout=30))
            if frame.get("id") == call_id:
                if "error" in frame:
                    return {"ok": False, "rpc_error": frame["error"]}
                return frame.get("result") or {}


class Report:
    def __init__(self) -> None:
        self.failures = 0

    def check(self, step: str, condition: bool, detail: str) -> bool:
        mark = "PASS" if condition else "FAIL"
        if not condition:
            self.failures += 1
        print(f"{mark}  {step:<34} {detail[:150]}")
        return condition


def why(result: dict[str, Any]) -> str:
    return str(result.get("reason") or result.get("error") or result.get("rpc_error") or "")


async def run(home: str) -> int:
    import websockets  # imported here so --help works without the dependency

    endpoint = attach(home)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    report = Report()
    project_id: str | None = None

    async with websockets.connect(endpoint["url"], subprotocols=endpoint["protocols"],
                                  max_size=None) as ws:
        rpc = Rpc(ws)
        base = await rpc.call("status")
        report.check("read status", base.get("ok") is True,
                     f"plugin_version={base.get('plugin_version')}")
        try:
            refused = await rpc.call("project_create", {"name": f"live-smoke {stamp}"})
            report.check("project_create without a tick", refused.get("ok") is False, why(refused))

            made = await rpc.call("project_create", {"name": f"live-smoke {stamp}",
                                                     "goal": "prove the user path live",
                                                     "confirmed": True})
            project_id = (made.get("effect") or {}).get("project_id")
            report.check("project_create", made.get("ok") is True and bool(project_id),
                         f"{project_id} — {why(made)}")

            defined = await rpc.call("define_workflow", {"key": f"live-smoke-{stamp}",
                                                         "title": f"Live smoke {stamp}",
                                                         "graph": GRAPH, "confirmed": True})
            workflow_id = defined.get("workflow_id")
            report.check("define_workflow", defined.get("ok") is True and bool(workflow_id),
                         f"{workflow_id} — {why(defined)}")
            if not workflow_id:
                return 1

            checked = await rpc.call("validate_revision", {"workflow_id": workflow_id})
            report.check("validate_revision", checked.get("ok") is True and not checked.get("errors"),
                         f"errors={len(checked.get('errors') or [])} "
                         f"warnings={len(checked.get('warnings') or [])}")

            linked = await rpc.call("project_link", {"project_id": project_id,
                                                     "workflow_id": workflow_id, "confirmed": True})
            report.check("project_link", linked.get("ok") is True, why(linked))

            policy = await rpc.call("policy_set", {"workflow_id": workflow_id, "mode": "assisted",
                                                   "confirmed": True})
            report.check("policy_set assisted", policy.get("ok") is True, why(policy))

            paused = await rpc.call("pause", {"workflow_id": workflow_id, "paused": True,
                                              "reason": "live smoke", "confirmed": True})
            report.check("pause", paused.get("ok") is True, why(paused))
            mid = await rpc.call("status", {"workflow_id": workflow_id})
            row = next((w for w in mid.get("workflows", []) if w.get("workflow_id") == workflow_id), {})
            report.check("status reads paused", row.get("status") == "paused", f"status={row.get('status')}")

            resumed = await rpc.call("pause", {"workflow_id": workflow_id, "paused": False,
                                               "reason": "live smoke", "confirmed": True})
            report.check("resume", resumed.get("ok") is True, why(resumed))

            done = await rpc.call("workflow_complete", {"workflow_id": workflow_id, "confirmed": True})
            effect = done.get("effect") or {}
            report.check("workflow_complete", done.get("ok") is True and effect.get("status") == "completed",
                         f"bound={effect.get('bound_cards')} open={len(effect.get('open_cards') or [])} "
                         f"never_read={len(effect.get('never_read') or [])}")

            after = await rpc.call("status", {"workflow_id": workflow_id})
            row = next((w for w in after.get("workflows", []) if w.get("workflow_id") == workflow_id), {})
            report.check("status reads completed", row.get("status") == "completed",
                         f"status={row.get('status')} mode={(row.get('policy') or {}).get('mode')}")
        finally:
            if project_id:
                gone = await rpc.call("project_delete", {"project_id": project_id, "intent": "delete",
                                                         "confirmed": True})
                kept = (gone.get("effect") or {}).get("kept_workflows")
                report.check("project_delete keeps the plan", gone.get("ok") is True and bool(kept),
                             f"kept_workflows={kept}")

        log = await rpc.call("events", {"after": base.get("event_cursor", 0), "limit": 100})
        types = [e.get("type") for e in log.get("events", [])]
        report.check("events written", len(types) > 0, ", ".join(dict.fromkeys(t for t in types if t)))

    print(f"\n{'OK' if report.failures == 0 else 'FAILED'}: {report.failures} failing step(s)")
    return 0 if report.failures == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--home", default=os.environ.get("HERMES_HOME", os.path.expanduser("~/.hermes")),
                        help="HERMES_HOME of the profile whose gateway serves the plugin")
    args = parser.parse_args()
    return asyncio.run(run(os.path.expanduser(args.home)))


if __name__ == "__main__":
    sys.exit(main())
