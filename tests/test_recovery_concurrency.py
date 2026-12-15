"""Two sweeps at once must not overrun a plan's recovery cap (MASTER_ROADMAP M102-5).

The per-step count is safe: two retries of the same step derive the same op key and the second is refused as in
flight. The per-*plan* cap was not: ``retry_step`` read the budget outside any write transaction and booked the
attempt only after Hermes' unblock, so two sweeps at once (the schedule and *Check now*, or two gateway processes)
working on *different* steps could both see one recovery left and both retry. These tests run real processes
against one data directory and a host that takes its time between the call and its answer.
"""

from __future__ import annotations

import json
import os
import sqlite3
import subprocess
import sys
import textwrap
import time
import unittest
from pathlib import Path

from _support import REPO, ActionCase, actions, db

TESTS = Path(__file__).resolve().parent
PLAN = {"nodes": [{"id": "a", "type": "task", "title": "A", "assignee": "coder", "max_automatic_retries": 1},
                  {"id": "b", "type": "task", "title": "B", "assignee": "coder", "max_automatic_retries": 1},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "a", "target": "end"}, {"source": "b", "target": "end"}]}

CHILD = textwrap.dedent(r"""
    import json, os, sqlite3, sys, time
    sys.path.insert(0, {tests!r})
    import _support
    from _support import actions, FakeBoard
    os.environ["HERMES_ORCHESTRATOR_DATA"] = {data!r}
    host_db, start_at, node, gap = {host_db!r}, {start_at!r}, sys.argv[1], {gap!r}

    class _Case:
        def addCleanup(self, *a, **k):
            pass

    parked = lambda tid, title: {{"id": tid, "title": title, "assignee": "coder", "status": "blocked",
                                  "block_kind": None, "consecutive_failures": 3, "session_id": None}}
    board = FakeBoard(tasks=[parked(t, n) for n, t in {cards!r}.items()])
    board.patch(_Case())

    def host_unblock(args):
        time.sleep(gap)  # the host's work between our call and its answer: the window two sweeps meet in
        with sqlite3.connect(host_db, timeout=30) as conn:
            conn.execute("INSERT INTO unblocks (task_id, node) VALUES (?, ?)", (args.get("task_id"), node))
        return {{"ok": True, "task_id": args.get("task_id"), "status": "ready"}}

    board.replies["kanban_unblock"] = host_unblock
    actions.set_handles(dispatch=board.dispatch)
    while time.time() < start_at:
        time.sleep(0.005)
    out = actions.retry_step({wid!r}, origin=actions.Origin.advisor(trigger="cron"), node_id=node)
    print(json.dumps({{"node": node, "ok": out.get("ok"), "reason": out.get("reason")}}))
""")


class TwoSweepsAtOnce(ActionCase):

    def race(self, *, cap: int, gap: float = 0.8) -> tuple[list[dict], list[tuple], int]:
        self.board.model_kanban_idempotency()
        ui = actions.Origin.ui(rpc="test", confirmed=True)
        wid = actions.define_workflow(origin=ui, key="race", graph=PLAN)["workflow_id"]
        created = actions.create_tasks(wid, origin=ui, node_ids=["a", "b"], assignees={"a": "coder", "b": "coder"})
        self.assertTrue(created["ok"], created.get("reason"))
        self.assertTrue(actions.set_policy(origin=ui, workflow_id=wid, mode="autonomous",
                                           limits={"max_automatic_recoveries_per_workflow": cap})["ok"])
        cards = {b["node_id"]: b["kanban_task_id"] for b in db.connect().execute(
            "SELECT node_id, kanban_task_id FROM node_task_binding WHERE workflow_id = ?", (wid,)).fetchall()}
        host_db = os.path.join(self._data_dir, "host-board.db")
        with sqlite3.connect(host_db) as conn:
            conn.execute("CREATE TABLE unblocks (id INTEGER PRIMARY KEY, task_id TEXT, node TEXT)")
        start_at = time.time() + 4.0
        script = CHILD.format(tests=str(TESTS), data=self._data_dir, host_db=host_db, start_at=start_at, gap=gap,
                              wid=wid, cards=cards)
        env = {**os.environ, "HERMES_ORCHESTRATOR_DATA": self._data_dir, "PYTHONDONTWRITEBYTECODE": "1"}
        procs = [subprocess.Popen([sys.executable, "-c", script, node], cwd=str(REPO), env=env, stdout=subprocess.PIPE,
                                  stderr=subprocess.PIPE, text=True, encoding="utf-8") for node in ("a", "b")]
        results = []
        for proc in procs:
            out, err = proc.communicate(timeout=120)
            self.assertEqual(proc.returncode, 0, err[-2000:])
            results.append(json.loads(out.strip().splitlines()[-1]))
        with sqlite3.connect(host_db) as conn:
            unblocks = conn.execute("SELECT task_id, node FROM unblocks").fetchall()
        counted = db.connect().execute("SELECT COUNT(*) FROM attempt WHERE workflow_id = ? AND recovery = 1",
                                       (wid,)).fetchone()[0]
        return results, unblocks, counted

    def test_one_recovery_left_means_one_retry_whoever_asks_first(self) -> None:
        results, unblocks, counted = self.race(cap=1)
        self.assertEqual(len(unblocks), 1, f"the plan's cap of 1 was overrun: {unblocks} {results}")
        self.assertEqual(counted, 1)
        refused = [r for r in results if not r["ok"]]
        self.assertEqual(len(refused), 1, results)
        self.assertIn("recover", refused[0]["reason"])

    def test_with_room_for_both_both_retry(self) -> None:
        results, unblocks, counted = self.race(cap=2, gap=0.3)
        self.assertEqual((len(unblocks), counted), (2, 2), results)


if __name__ == "__main__":
    unittest.main()
