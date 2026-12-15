"""Two starts at once must not overrun *Cards at once* (MASTER_ROADMAP M102-5).

``create_tasks`` checks the limit before it claims a node, from what it read; a second process starting a
*different* step of the same plan at the same moment (a person's click and an autonomous agent, or two gateway
processes) read the same state, so both could see the last place free and both create a card. These tests run
real processes against one data directory and a host that takes its time to create the card.
"""

from __future__ import annotations

import json
import os
import sqlite3
import subprocess
import sys
import textwrap
import time
from pathlib import Path

from _support import REPO, ActionCase, actions

TESTS = Path(__file__).resolve().parent
PLAN = {"nodes": [{"id": "a", "type": "task", "title": "A", "assignee": "coder"},
                  {"id": "b", "type": "task", "title": "B", "assignee": "coder"},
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

    board = FakeBoard(tasks=[])
    board.patch(_Case())

    def host_create(args):
        time.sleep(gap)  # the host's work between our call and its answer: the window two starts meet in
        with sqlite3.connect(host_db, timeout=30) as conn:
            cur = conn.execute("INSERT INTO cards (node) VALUES (?)", (node,))
            return {{"ok": True, "task_id": f"t-{{node}}-{{cur.lastrowid}}", "status": "ready"}}

    board.replies["kanban_create"] = host_create
    actions.set_handles(dispatch=board.dispatch)
    while time.time() < start_at:
        time.sleep(0.005)
    out = actions.create_tasks({wid!r}, origin=actions.Origin.ui(rpc="test", confirmed=True), node_ids=[node],
                               assignees={{node: "coder"}})
    print(json.dumps({{"node": node, "created": [c["node_id"] for c in out["effect"].get("created") or []],
                      "skipped": out["effect"].get("skipped") or []}}))
""")


class TwoStartsAtOnce(ActionCase):

    def race(self, *, cap: int, gap: float = 0.8) -> tuple[list[dict], list[tuple]]:
        ui = actions.Origin.ui(rpc="test", confirmed=True)
        wid = actions.define_workflow(origin=ui, key="race-cap", graph=PLAN)["workflow_id"]
        self.assertTrue(actions.set_policy(origin=ui, workflow_id=wid, mode="autonomous",
                                           limits={"max_parallel_tasks": cap})["ok"])
        host_db = os.path.join(self._data_dir, "host-board.db")
        with sqlite3.connect(host_db) as conn:
            conn.execute("CREATE TABLE cards (id INTEGER PRIMARY KEY, node TEXT)")
        script = CHILD.format(tests=str(TESTS), data=self._data_dir, host_db=host_db, start_at=time.time() + 4.0,
                              gap=gap, wid=wid)
        env = {**os.environ, "HERMES_ORCHESTRATOR_DATA": self._data_dir, "PYTHONDONTWRITEBYTECODE": "1"}
        procs = [subprocess.Popen([sys.executable, "-c", script, node], cwd=str(REPO), env=env, stdout=subprocess.PIPE,
                                  stderr=subprocess.PIPE, text=True, encoding="utf-8") for node in ("a", "b")]
        results = []
        for proc in procs:
            out, err = proc.communicate(timeout=120)
            self.assertEqual(proc.returncode, 0, err[-2000:])
            results.append(json.loads(out.strip().splitlines()[-1]))
        with sqlite3.connect(host_db) as conn:
            cards = conn.execute("SELECT node FROM cards").fetchall()
        return results, cards

    def test_one_place_left_means_one_card_whoever_starts_first(self) -> None:
        results, cards = self.race(cap=1)
        self.assertEqual(len(cards), 1, f"Cards at once = 1 was overrun: {cards} {results}")
        held = [s for r in results for s in r["skipped"]]
        self.assertEqual(len(held), 1, results)
        self.assertIn("Cards at once", held[0]["reason"])

    def test_with_room_for_both_both_start(self) -> None:
        results, cards = self.race(cap=2, gap=0.3)
        self.assertEqual(len(cards), 2, results)


if __name__ == "__main__":
    import unittest
    unittest.main()
