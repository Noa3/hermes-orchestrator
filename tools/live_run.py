#!/usr/bin/env python3
"""Live run: one plan from "Start tasks" to "Complete", on the real board, worked by a real dispatched agent.

The last piece of the goal no other check covers: a confirmed ``create_tasks`` puts a real card on the real
Kanban board, Hermes' own dispatcher hands it to a worker, the worker does the work and completes the card,
and the workflow is finished — with a pause and resume in the middle, and a repeated start that must not
create a second card. It is the user path, through the RPC door the pane uses:

    project_create -> define_workflow (one task, under the project) -> validate_revision -> dry run
    -> create_tasks -> create_tasks again (no second card) -> pause -> resume -> wait for the worker
    -> the work exists -> workflow_complete

Cost guard: before any card exists, the assignee profile's configured model is read from that profile's
own ``config.yaml`` and must equal ``--expect-model``. A mismatch stops the run with nothing created, so
this tool never hands a card to a paid worker by accident.

The task is deliberately small and checkable: write one file with an exact line. The tool reads the file
back; it does not trust the card's status alone.

What it leaves behind: the project, the completed workflow, one done card on the board, and the file.

Credential rule as in live_smoke: tickets are single-use and never printed.

Usage:
    python3 tools/live_run.py --home ~/.hermes/profiles/<profile> --assignee <worker-profile> --expect-model <model>
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import sys
import time
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))
from live_plan import Gateway, http_get, profile_of  # noqa: E402
from live_smoke import MiniWebSocket, Report, attach, why  # noqa: E402

DONE = "done"


async def close_quietly(ws: MiniWebSocket) -> None:
    """Close a socket the gateway may already have closed; a second close is not a failure of the run."""
    try:
        await ws.close()
    except (ConnectionError, OSError):
        pass


def profile_model(profile: str) -> str:
    """The model a profile's workers run on, from its own config (``model.default`` or ``model``)."""
    root = Path.home() / ".hermes"
    config = root / "config.yaml" if profile == "default" else root / "profiles" / profile / "config.yaml"
    if not config.is_file():
        return ""
    model_line, in_model = "", False
    for raw in config.read_text(encoding="utf-8-sig").splitlines():
        if raw.startswith("model:"):
            value = raw.split(":", 1)[1].strip()
            if value:
                return value.strip("'\"")
            in_model = True
            continue
        if in_model:
            if raw and not raw.startswith((" ", "\t")):
                break
            stripped = raw.strip()
            if stripped.startswith("default:"):
                model_line = stripped.split(":", 1)[1].strip().strip("'\"")
                break
    return model_line


async def run(args: argparse.Namespace) -> int:
    home = os.path.expanduser(args.home)
    profile = profile_of(home)
    report = Report()
    stamp = time.strftime("%Y%m%d-%H%M%S")
    target = Path(args.output_dir).expanduser() / f"RESULT-{stamp}.md"
    line = f"orchestrator live run {stamp} ok"

    worker_model = profile_model(args.assignee)
    if not report.check("assignee runs on the expected model", worker_model == args.expect_model,
                        f"{args.assignee} -> {worker_model or '?'} (expected {args.expect_model})"):
        print("\nSTOPPED before anything was created: the worker would not run on the expected model.")
        return 1

    endpoint = attach(home)
    origin = str(endpoint.get("endpoint", {}).get("api_origin") or "")
    ws = await MiniWebSocket.connect(endpoint["url"], endpoint["protocols"])
    gw = Gateway(ws)
    try:
        base = await gw.plugin("status")
        report.check("read status", base.get("ok") is True,
                     f"profile={profile} plugin_version={base.get('plugin_version')}")

        made = await gw.plugin("project_create", {"name": f"Live run {stamp}", "confirmed": True,
                                                  "goal": "Prove a plan runs from start to finish on the real board"})
        project_id = (made.get("effect") or {}).get("project_id")
        if not report.check("project_create", made.get("ok") is True and bool(project_id), str(project_id)):
            return 1

        prompt = (f"Create the directory {target.parent} if it does not exist, then write the file {target} "
                  f"containing exactly this one line and nothing else:\n\n{line}\n\nDo nothing else. Then "
                  f"complete this Kanban task with a one-line summary saying the file was written.")
        graph = {"nodes": [{"id": "write", "type": "task", "title": f"Write the live-run marker file ({stamp})",
                            "assignee": args.assignee, "prompt": prompt},
                           {"id": "end", "type": "terminal", "title": "Done"}],
                 "edges": [{"source": "write", "target": "end"}]}
        defined = await gw.plugin("define_workflow", {"key": f"live-run-{stamp}", "title": f"Live run {stamp}",
                                                      "graph": graph, "board": args.board,
                                                      "project_id": project_id, "confirmed": True})
        wid = defined.get("workflow_id")
        if not report.check("define_workflow under the project", defined.get("ok") is True and bool(wid),
                            f"{wid} — {why(defined)}"):
            return 1

        checked = await gw.plugin("validate_revision", {"workflow_id": wid})
        report.check("validate_revision", checked.get("ok") is True and not checked.get("errors"),
                     f"errors={checked.get('errors') or []} warnings={len(checked.get('warnings') or [])}")

        dry = http_get(origin, profile, f"/workflows/{wid}/dry-run")
        start = dry.get("start") or {}
        report.check("dry run says a start would work", start.get("possible") is True,
                     f"blocked_by={start.get('blocked_by')} tasks={len(dry.get('tasks') or [])}")

        # As the pane does it (index.tsx, the per-node start): the person picks the agent in the same click,
        # which is what `user_choice` asks for in Manual mode — an assignee written in the plan is not a pick.
        start_params = {"workflow_id": wid, "node_ids": ["write"], "assignees": {"write": args.assignee},
                        "confirmed": True}
        created = await gw.plugin("create_tasks", start_params)
        cards = [c.get("task_id") for c in (created.get("created") or []) if isinstance(c, dict)]
        if not report.check("create_tasks puts one real card on the board", created.get("ok") is True
                            and len(cards) == 1, f"cards={cards} — {why(created)}"):
            return 1
        card = str(cards[0])

        again = await gw.plugin("create_tasks", start_params)
        status = await gw.plugin("status", {"workflow_id": wid})
        row = next((w for w in status.get("workflows", []) if w.get("workflow_id") == wid), {})
        # An identical second start is replayed from the ledger and may name the same card again; what must
        # not happen is a card that was not there before.
        named = {str(c.get("task_id")) for c in (again.get("created") or []) if isinstance(c, dict)}
        report.check("a second start creates no second card", named <= {card}
                     and len(row.get("bindings") or []) == 1,
                     f"named={sorted(named)} bindings={len(row.get('bindings') or [])} — {why(again)}")

        paused = await gw.plugin("pause", {"workflow_id": wid, "paused": True, "reason": "live run",
                                           "confirmed": True})
        mid = await gw.plugin("status", {"workflow_id": wid})
        mrow = next((w for w in mid.get("workflows", []) if w.get("workflow_id") == wid), {})
        report.check("pause", paused.get("ok") is True and mrow.get("status") == "paused",
                     f"status={mrow.get('status')}")
        resumed = await gw.plugin("pause", {"workflow_id": wid, "paused": False, "reason": "live run",
                                            "confirmed": True})
        rrow = next((w for w in (await gw.plugin("status", {"workflow_id": wid})).get("workflows", [])
                     if w.get("workflow_id") == wid), {})
        report.check("resume", resumed.get("ok") is True and rrow.get("status") != "paused",
                     f"status={rrow.get('status')}")

        # --- the dispatcher and the worker: nothing of ours runs here, we only read --------------------
        # The socket would sit idle for a minute or more, unanswered pings and all, and the gateway closes
        # such a socket; close it ourselves and open a fresh one for the steps after the wait.
        await close_quietly(ws)
        print(f"\n… waiting for Hermes' dispatcher to give {card} to {args.assignee} (up to {args.timeout}s)")
        deadline = time.monotonic() + args.timeout
        board_status = ""
        seen: list[str] = []
        while time.monotonic() < deadline:
            page = http_get(origin, profile, f"/board?board={args.board}&limit=200&preview=0")
            task = next((t for t in page.get("tasks", []) if str(t.get("id")) == card), {})
            now = str(task.get("status") or "?")
            if now != board_status:
                board_status = now
                seen.append(now)
                print(f"   {time.strftime('%H:%M:%S')}  card {card}: {now}")
            if now in (DONE, "archived") or now == "blocked":
                break
            await asyncio.sleep(15)
        report.check("the worker finished the card", board_status == DONE,
                     f"card states seen: {' -> '.join(seen) or 'none'}")
        written = target.read_text(encoding="utf-8-sig").strip() if target.is_file() else None
        report.check("the work exists", written == line,
                     f"{target}: {written!r}" if written is not None else f"{target} not found")

        endpoint = attach(home)
        ws = await MiniWebSocket.connect(endpoint["url"], endpoint["protocols"])
        gw = Gateway(ws)
        # No sweep and no reconcile call first: since 0.5.4 a plain status read asks the board itself, which
        # is the claim under test — nothing of ours saw the card move.
        after = await gw.plugin("status", {"workflow_id": wid})
        arow = next((w for w in after.get("workflows", []) if w.get("workflow_id") == wid), {})
        projected = {p.get("node_id"): p.get("derived_state") for p in arow.get("projection") or []}
        report.check("our reads see it without a sweep", projected.get("write") == DONE
                     and (arow.get("progress") or {}).get("all_done") is True,
                     f"projection={projected} basis={(arow.get('progress') or {}).get('basis')!r}")

        done = await gw.plugin("workflow_complete", {"workflow_id": wid, "confirmed": True})
        effect = done.get("effect") or {}
        report.check("workflow_complete with nothing left open", done.get("ok") is True
                     and effect.get("status") == "completed" and not effect.get("open_cards"),
                     f"bound={effect.get('bound_cards')} open={effect.get('open_cards')} "
                     f"never_read={effect.get('never_read')}")
        print(f"\nproject {project_id} · workflow {wid} · card {card} · file {target}")
    finally:
        await close_quietly(ws)

    print(f"\n{'OK' if report.failures == 0 else 'FAILED'}: {report.failures} failing step(s)")
    return 0 if report.failures == 0 else 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--home", default=os.environ.get("HERMES_HOME", os.path.expanduser("~/.hermes")),
                        help="HERMES_HOME of the profile whose plugin should drive the run")
    parser.add_argument("--assignee", required=True, help="profile that should work the card")
    parser.add_argument("--expect-model", required=True,
                        help="the model the assignee must be configured with, or nothing is created")
    parser.add_argument("--board", default="default", help="Kanban board slug")
    parser.add_argument("--output-dir", default="~/.hermes/profiles/code/cache/scratch/orchestrator-live-run",
                        help="where the worker writes its marker file")
    parser.add_argument("--timeout", type=int, default=1500, help="seconds to wait for the worker")
    return asyncio.run(run(parser.parse_args()))


if __name__ == "__main__":
    sys.exit(main())
