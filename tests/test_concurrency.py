"""Concurrent creates of the same node from separate processes: one card, whatever the op keys.

The host's ``idempotency_key`` is not an atomic guard. ``hermes_cli/kanban_db.py`` ``create_task``
(1184-1193) looks the key up *before* its write transaction — its own comment: "a concurrent-create race
may insert twice, the next lookup stabilises on the newest". So two callers that reach the host together
with the same node-scoped key can still get two cards. Our side must make sure they never reach it
together: the create of one node is reserved inside the claim's ``BEGIN IMMEDIATE`` transaction, so a
second caller — another click, Alpha's tool call, a resent RPC, a different op key — is refused while the
first is in flight and finds the binding once it settled.

These tests run real processes against one data directory and a shared board that models the host's
check-then-insert with a wide gap, so without the reservation they produce several cards.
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

from _support import REPO, ActionCase, actions, idempotency, model

TESTS = Path(__file__).resolve().parent

CHILD = textwrap.dedent(r"""
    import json, os, sqlite3, sys, time
    sys.path.insert(0, {tests!r})
    import _support
    from _support import actions, kanban_view, FakeBoard
    os.environ["HERMES_ORCHESTRATOR_DATA"] = {data!r}
    host_db, start_at, op_id, gap = {host_db!r}, {start_at!r}, sys.argv[1], {gap!r}

    class _Case:
        def addCleanup(self, *a, **k):
            pass

    board = FakeBoard()
    board.patch(_Case())

    def host_create(args):
        # hermes_cli/kanban_db.py create_task: the key lookup runs before the write transaction.
        conn = sqlite3.connect(host_db, timeout=30)
        try:
            key = args.get("idempotency_key")
            row = conn.execute("SELECT id FROM cards WHERE idem = ?", (key,)).fetchone()
            if row:
                return {{"ok": True, "task_id": row[0], "status": "ready"}}
            time.sleep(gap)
            cur = conn.execute("INSERT INTO cards (idem, assignee, op) VALUES (?, ?, ?)",
                               (key, args.get("assignee"), op_id))
            conn.commit()
            return {{"ok": True, "task_id": f"t-{{cur.lastrowid}}", "status": "ready"}}
        finally:
            conn.close()

    board.replies["kanban_create"] = host_create
    actions.set_handles(dispatch=board.dispatch)
    while time.time() < start_at:
        time.sleep(0.005)
    origin = (actions.Origin.tool(tool="orchestrator_create_tasks")
              if op_id.startswith("agent") else
              actions.Origin.ui(rpc="orchestrator.create_tasks", confirmed=True))
    out = actions.create_tasks({wid!r}, origin=origin, assignees={{"n1": "coder"}}, op_id=op_id)
    print(json.dumps({{"op": op_id, "ok": out.get("ok"), "created": out.get("created"),
                      "skipped": out.get("skipped"), "reason": out.get("reason")}}))
""")


class TestConcurrentCreates(ActionCase):

    def _race(self, op_ids: list[str], *, gap: float = 0.6, mode: str = "manual") -> tuple[list[dict], list[tuple]]:
        # Autonomous plans must name who does each step (V3); the person and the agent both create n1 for "coder".
        plan = model.Graph(nodes=(model.Node(id="n1", type="task", title="Do the thing", assignee="coder"),
                                  model.Node(id="end", type="terminal", title="Done")),
                           edges=(model.Edge(source="n1", target="end"),))
        wid = self.make_workflow(mode=mode, graph=plan)
        host_db = os.path.join(self._data_dir, "host-board.db")
        with sqlite3.connect(host_db) as conn:
            conn.execute("CREATE TABLE cards (id INTEGER PRIMARY KEY, idem TEXT, assignee TEXT, op TEXT)")
        start_at = time.time() + 4.0
        script = CHILD.format(tests=str(TESTS), data=self._data_dir, host_db=host_db, start_at=start_at,
                              gap=gap, wid=wid)
        env = {**os.environ, "HERMES_ORCHESTRATOR_DATA": self._data_dir, "PYTHONDONTWRITEBYTECODE": "1"}
        procs = [subprocess.Popen([sys.executable, "-c", script, op], cwd=str(REPO), env=env,
                                  stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                 for op in op_ids]
        results = []
        for proc in procs:
            out, err = proc.communicate(timeout=120)
            self.assertEqual(proc.returncode, 0, err[-2000:])
            results.append(json.loads(out.strip().splitlines()[-1]))
        with sqlite3.connect(host_db) as conn:
            cards = conn.execute("SELECT id, idem, assignee, op FROM cards").fetchall()
        self.wid = wid
        return results, cards

    def test_four_people_pressing_create_at_once_make_one_card(self) -> None:
        results, cards = self._race(["click-a", "click-b", "click-c", "click-d"])
        self.assertEqual(len(cards), 1, f"one node, one card — got {cards}")
        winners = [r for r in results if r["created"]]
        self.assertEqual(len(winners), 1, results)
        task_id = winners[0]["created"][0]["task_id"]
        losers = [r for r in results if not r["created"]]
        for r in losers:
            kinds = {s.get("kind") for s in r["skipped"] or []}
            self.assertTrue(kinds & {"node_in_flight", "bound"} or "already bound" in (r["reason"] or ""), r)
        rows = self.conn.execute("SELECT node_id, kanban_task_id FROM node_task_binding WHERE workflow_id = ?",
                                 (self.wid,)).fetchall()
        self.assertEqual([(r["node_id"], r["kanban_task_id"]) for r in rows], [("n1", task_id)])

    def test_alpha_and_a_person_creating_the_same_step_make_one_card(self) -> None:
        results, cards = self._race(["agent-alpha", "click-person"], mode="autonomous")
        self.assertEqual(len(cards), 1, f"one node, one card — got {cards}")

    def test_a_resent_request_with_the_same_op_key_replays_and_makes_one_card(self) -> None:
        results, cards = self._race(["resent-1", "resent-1"])
        self.assertEqual(len(cards), 1, f"one node, one card — got {cards}")


class TestReservationRules(ActionCase):
    """The reservation in one process: what it refuses, and that a crashed attempt does not wedge it."""

    def test_a_crashed_attempt_does_not_block_the_node_forever(self) -> None:
        wid = self.make_workflow()
        self.board.model_kanban_idempotency()
        # A claim taken long ago that never settled: the process died after claiming.
        db_conn = self.conn
        stale = "2000-01-01T00:00:00+00:00"
        db_conn.execute("INSERT INTO idempotency_key (op_id, caller, request_hash, state, created_at)"
                        " VALUES ('dead-op', 'ui', 'x', 'started', ?)", (stale,))
        db_conn.execute("INSERT INTO node_task_intent (op_id, workflow_id, node_id, deterministic_title, marker,"
                        " status, created_at, updated_at) VALUES ('dead-op', ?, 'n1', 'Do the thing', 'm',"
                        " 'planned', ?, ?)", (wid, stale, stale))
        db_conn.commit()
        out = actions.create_tasks(wid, origin=actions.Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
                                   assignees={"n1": "coder"}, op_id="fresh-op")
        self.assertTrue(out["ok"], out)
        self.assertEqual(len(self.board.cards), 1)

    def test_a_live_attempt_with_another_key_is_refused_and_nothing_is_sent(self) -> None:
        wid = self.make_workflow()
        self.board.model_kanban_idempotency()
        now = actions.model.utc_now()
        self.conn.execute("INSERT INTO idempotency_key (op_id, caller, request_hash, state, created_at)"
                          " VALUES ('live-op', 'ui', 'x', 'started', ?)", (now,))
        self.conn.execute("INSERT INTO node_task_intent (op_id, workflow_id, node_id, deterministic_title, marker,"
                          " status, created_at, updated_at) VALUES ('live-op', ?, 'n1', 'Do the thing', 'm',"
                          " 'planned', ?, ?)", (wid, now, now))
        self.conn.commit()
        out = actions.create_tasks(wid, origin=actions.Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
                                   assignees={"n1": "coder"}, op_id="other-op")
        self.assertEqual(self.board.tool_args("kanban_create"), [], "nothing reaches the host")
        kinds = [s.get("kind") for s in out.get("skipped") or []]
        self.assertIn("node_in_flight", kinds, out)
        self.assertIsNone(idempotency.peek(self.conn, "other-op:n1"), "a refusal spends no claim")


if __name__ == "__main__":
    unittest.main()
