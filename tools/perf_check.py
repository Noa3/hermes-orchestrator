#!/usr/bin/env python3
"""Performance targets, measured (REQUIREMENTS 38.25) — not asserted.

Builds a large, realistic install in a scratch directory and times the reads the pane really makes, through
the same resolver both doors use (``api.resolve_get``: the pane's REST route and the RPC ``read`` verb), so
what is measured is what is served, minus the HTTP hop. Nothing outside the scratch directory is touched:
``HERMES_HOME``, ``HERMES_KANBAN_HOME`` and ``HERMES_ORCHESTRATOR_DATA`` all point into it.

The install: 40 projects, 100 workflows of 7 nodes with 3 revisions each, the largest plan the Validator admits
(57 of 60 nodes, depth 23 of 24), ~240 cards on a REAL Hermes Kanban database (created by ``hermes_cli.kanban_db`` itself, half of them done),
and a few thousand events. Each read runs 30 times after 2 warm-ups; p50/p95/max are reported and p95 is held
against the target. Targets are UX budgets, not fitted to the numbers: the pane polls every 5 s and a read
the person waits for should land well under a third of a second.

Usage (needs Hermes importable — the host's own interpreter):
    python3 tools/perf_check.py            # exit 0 when every p95 is within its target
"""

from __future__ import annotations

import json
import os
try:
    import resource  # POSIX only: the peak-memory line is skipped where it does not exist
except ImportError:
    resource = None  # type: ignore[assignment]
import statistics
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any, Callable

REPO = Path(__file__).resolve().parents[1]
SCRATCH = Path(tempfile.mkdtemp(prefix="hermes-orchestrator-perf-"))
os.environ["HERMES_HOME"] = str(SCRATCH / "home")
os.environ["HERMES_KANBAN_HOME"] = str(SCRATCH / "home")
os.environ["HERMES_ORCHESTRATOR_DATA"] = str(SCRATCH / "data")
(SCRATCH / "home").mkdir(parents=True)
sys.path.insert(0, str(REPO / "backend"))

#: p95 budgets in milliseconds, per read the pane makes.
TARGETS_MS: dict[str, float] = {
    "load: every module register() wires (cold)": 600,
    "/status (100 workflows, board read)": 300,
    "/workflows/{big} (57 nodes, 56 cards)": 300,
    "/workflows/{big}/validate": 300,
    "/events first page (200)": 100,
    "/events poll (nothing new)": 30,
    "/attention (open)": 100,
    "/projects": 100,
    "/board (preview, ~240 cards)": 500,
    "/worker-trail (20 cards)": 100,
}


def cold_import_ms(runs: int = 5) -> list[float]:
    # The modules register() wires (doors, tools, hooks, the shared read models) — the package root itself is lean.
    code = ("import time; t = time.perf_counter(); "
            "import orchestrator.rpc, orchestrator.tools, orchestrator.hooks, orchestrator.api, orchestrator.actions, "
            "orchestrator.views, orchestrator.advisor; print((time.perf_counter() - t) * 1000)")
    env = dict(os.environ, PYTHONPATH=str(REPO / "backend"))
    return [float(subprocess.run([sys.executable, "-c", code], env=env, capture_output=True, text=True, encoding="utf-8", errors="replace",
                                 check=True).stdout.strip()) for _ in range(runs)]


def main() -> int:
    from hermes_cli import kanban_db as kb  # the host's own board code builds the board
    from hermes_cli.kanban_db_connect import connect as kb_connect

    from orchestrator import actions, api, db

    print(f"scratch: {SCRATCH}")
    kb.init_db()
    board = kb_connect()

    def dispatch(tool: str, args: dict[str, Any]) -> str:
        """``kanban_create`` and friends answered by Hermes' real Kanban code, in the host's reply shapes."""
        if tool == "kanban_create":
            task_id = kb.create_task(board, title=str(args.get("title") or ""), assignee=args.get("assignee"),
                                     parents=list(args.get("parents") or ()), created_by="hermes-orchestrator",
                                     idempotency_key=args.get("idempotency_key"))
            board.commit()
            return json.dumps({"ok": True, "task_id": task_id, "status": kb.get_task(board, task_id).status})
        if tool == "kanban_list":
            return json.dumps({"tasks": [], "count": 0, "limit": 1, "truncated": False})
        return json.dumps({"ok": True, "task_id": args.get("task_id")})

    actions.set_handles(dispatch=dispatch)
    ui = actions.Origin.ui(rpc="perf", confirmed=True)

    t0 = time.perf_counter()
    small_ids: list[str] = []
    made = [actions.create_project(origin=ui, name=f"Project {p:02d}", goal=f"Goal {p}") for p in range(40)]
    assert all(m["ok"] for m in made), made[0]
    projects = [m["effect"]["project_id"] for m in made]
    for w in range(100):
        nodes = [{"id": "a", "type": "task", "title": f"Split {w}", "assignee": "default"}]
        nodes += [{"id": f"b{i}", "type": "task", "title": f"Branch {w}.{i}", "assignee": "default"} for i in range(4)]
        nodes += [{"id": "m", "type": "task", "title": f"Merge {w}", "assignee": "default"},
                  {"id": "end", "type": "terminal", "title": "Done"}]
        edges = [{"source": "a", "target": f"b{i}"} for i in range(4)]
        edges += [{"source": f"b{i}", "target": "m"} for i in range(4)] + [{"source": "m", "target": "end"}]
        for rev in range(3):
            out = actions.define_workflow(origin=ui, key=f"flow-{w}", title=f"Flow {w} r{rev}",
                                          graph={"nodes": nodes, "edges": edges},
                                          project_id=projects[w % len(projects)])
            assert out["ok"], out["reason"]
        small_ids.append(out["workflow_id"])
    # The largest plan the Validator admits (V5: at most 60 nodes, depth 24, fan-out 4): a start node, eleven
    # waves of four parallel steps closed by one node that opens the next wave, and the end. 57 nodes, depth 23.
    big_nodes = [{"id": "s", "type": "task", "title": "Start", "assignee": "default"}]
    big_edges = [{"source": "s", "target": f"b0_{i}"} for i in range(4)]
    for wave in range(11):
        big_nodes += [{"id": f"b{wave}_{i}", "type": "task", "title": f"Step {wave}.{i}", "assignee": "default"}
                      for i in range(4)]
        big_nodes.append({"id": f"c{wave}", "type": "task", "title": f"Close {wave}", "assignee": "default"})
        big_edges += [{"source": f"b{wave}_{i}", "target": f"c{wave}"} for i in range(4)]
        big_edges += ([{"source": f"c{wave}", "target": f"b{wave + 1}_{i}"} for i in range(4)] if wave < 10
                      else [{"source": "c10", "target": "end"}])
    defined = actions.define_workflow(origin=ui, key="big", title="Big plan",
                                      graph={"nodes": big_nodes + [{"id": "end", "type": "terminal", "title": "Done"}],
                                             "edges": big_edges})
    assert defined["ok"], defined["reason"]
    big = defined["workflow_id"]
    created = actions.create_tasks(big, origin=ui, assignees={n["id"]: "default" for n in big_nodes})
    assert created["ok"], created["reason"]
    for wf in small_ids[:30]:
        assert actions.create_tasks(wf, origin=ui, assignees={n: "default" for n in ("a", "b0", "b1", "b2", "b3",
                                                                                     "m")})["ok"]
    for wf in small_ids[:50]:
        for _ in range(10):
            actions.set_pause(wf, origin=ui, paused=True)
            actions.set_pause(wf, origin=ui, paused=False)
    ids = [r[0] for r in board.execute("SELECT id FROM tasks ORDER BY id")]
    board.executemany("UPDATE tasks SET status = 'done' WHERE id = ?", [(i,) for i in ids[: len(ids) // 2]])
    board.commit()
    seeded_s = time.perf_counter() - t0
    print(f"seeded in {seeded_s:.1f} s: 40 projects, 101 workflows, {len(ids)} cards on a real board")

    def read(target: str) -> Callable[[], Any]:
        route, path, query = api.resolve_get(target)  # (route, path_params, query), as the doors call it
        return lambda: route["handler"](query, path)

    with db.db() as conn:  # the newest event: where a pane that is up to date polls from
        cursor = int(conn.execute("SELECT MAX(id) FROM event").fetchone()[0] or 0)
        events_total = int(conn.execute("SELECT COUNT(*) FROM event").fetchone()[0])
    print(f"events in the log: {events_total}")
    task_ids = ",".join(ids[:20])
    reads: dict[str, Callable[[], Any]] = {
        "/status (100 workflows, board read)": read("/status"),
        "/workflows/{big} (57 nodes, 56 cards)": read(f"/workflows/{big}"),
        "/workflows/{big}/validate": read(f"/workflows/{big}/validate"),
        "/events first page (200)": read("/events?after=0&limit=200"),
        "/events poll (nothing new)": read(f"/events?after={cursor}&limit=200"),
        "/attention (open)": read("/attention?state=open"),
        "/projects": read("/projects"),
        "/board (preview, ~240 cards)": read("/board?preview=1&limit=500"),
        "/worker-trail (20 cards)": read(f"/worker-trail?task_ids={task_ids}"),
    }
    results: dict[str, list[float]] = {"load: every module register() wires (cold)": cold_import_ms()}
    for name, call in reads.items():
        status, body = call()
        # Every read must answer for real: a 4xx here would time an error path, not the read.
        assert status in (200, 422) and body.get("ok", True) is not False or status == 503, (name, status, str(body)[:300])
        for _ in range(2):
            call()
        samples = []
        for _ in range(30):
            t = time.perf_counter()
            call()
            samples.append((time.perf_counter() - t) * 1000)
        results[name] = samples

    failed = 0
    print(f"\n{'read':45} {'p50':>8} {'p95':>8} {'max':>8} {'target':>8}")
    for name, samples in results.items():
        ordered = sorted(samples)
        p95 = ordered[max(0, round(0.95 * len(ordered)) - 1)]
        ok = p95 <= TARGETS_MS[name]
        failed += not ok
        print(f"{name:45} {statistics.median(ordered):8.1f} {p95:8.1f} {ordered[-1]:8.1f} {TARGETS_MS[name]:8.0f}"
              f"  {'ok' if ok else 'OVER'}")
    data_db = Path(os.environ["HERMES_ORCHESTRATOR_DATA"]) / "data.db"
    peak = (f"{resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024:.0f} MB" if resource is not None
            else "not measurable on this OS")
    print(f"\nplugin database: {data_db.stat().st_size / 1e6:.1f} MB · board: "
          f"{(SCRATCH / 'home' / 'kanban.db').stat().st_size / 1e6:.1f} MB · this process peak RSS "
          f"(Hermes imports included): {peak}")
    print("OK: every p95 within its target" if not failed else f"FAILED: {failed} read(s) over target")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
