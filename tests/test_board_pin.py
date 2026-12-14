"""A workflow's cards stay on one board (I7), even when it was created without naming one.

Found in the real desktop (the E2E): a plan stored through the pane's form carries no board, and every start
resolved "the board the host currently has selected" again — never recording it. The tab then said "no board
pinned" next to a card on `default`, and a person who switched boards in Hermes between two starts would have
had the second card created on a different board than the first, with nothing in this plugin noticing.

Now the first card pins the board it was created on; later calls use the pin; and a workflow that already has
cards but was never pinned (data from before the fix) follows its cards, not the host's current selection.
"""
from __future__ import annotations

import os
import shutil
import tempfile
import unittest

from _support import actions, db, model, store  # noqa: F401  (actions first)
from _support import FakeBoard, graph


def three_task_plan() -> model.Graph:
    return graph(((("a", "task", "First"), ("b", "task", "Second"), ("c", "task", "Third"),
                   ("end", "terminal", "Done"))),
                 (("a", "end"), ("b", "end"), ("c", "end")))


class BoardPin(unittest.TestCase):
    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-pin-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.conn = db.connect(create=True)
        self.board = FakeBoard(boards=("default", "other"), current="default")
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.clear_handles)

        def seed(conn):
            # No board: exactly what the pane's workflow form stores.
            wid = store.ensure_workflow(conn, key="wf-pin", title="Pin test")["id"]
            store.put_revision(conn, wid, three_task_plan(), base_revision=0, actor="tester")
            return wid
        self.wid = str(db.with_write(seed))

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    def _start(self, node: str) -> dict:
        return actions.create_tasks(self.wid, origin=actions.Origin.ui(rpc="create_tasks", confirmed=True),
                                    node_ids=[node], assignees={node: "coder"})

    def _workflow_board(self):
        with db.db() as conn:
            return store.get_workflow(conn, self.wid)["board"]

    def test_the_first_card_pins_the_board_it_was_created_on(self):
        self.assertIsNone(self._workflow_board())
        out = self._start("a")
        self.assertTrue(out["ok"], out)
        self.assertEqual(self._workflow_board(), "default")

    def test_a_later_board_switch_in_the_host_does_not_move_the_workflow(self):
        self._start("a")
        self.board.current = "other"  # the person selects another board in Hermes
        out = self._start("b")
        self.assertTrue(out["ok"], out)
        boards = [args.get("board") for args in self.board.tool_args("kanban_create")]
        self.assertEqual(boards, ["default", "default"], "the second card left the workflow's board")

    def test_an_unpinned_workflow_with_cards_follows_its_cards(self):
        # Data written before the pin existed: a card on `default`, but the workflow row has no board.
        def bind(conn):
            conn.execute("INSERT INTO node_task_binding (workflow_id, node_id, kanban_task_id, board, op_id,"
                         " bound_at) VALUES (?, 'a', 't-old', 'default', 'legacy', 'then')", (self.wid,))
        db.with_write(bind)
        self.board.current = "other"
        out = self._start("b")
        self.assertTrue(out["ok"], out)
        self.assertEqual([args.get("board") for args in self.board.tool_args("kanban_create")], ["default"])
        self.assertEqual(self._workflow_board(), "default")

    def test_cards_on_two_boards_refuse_rather_than_pick_one(self):
        def bind(conn):
            for node, task, board in (("a", "t-1", "default"), ("b", "t-2", "other")):
                conn.execute("INSERT INTO node_task_binding (workflow_id, node_id, kanban_task_id, board, op_id,"
                             " bound_at) VALUES (?, ?, ?, ?, 'legacy', 'then')", (self.wid, node, task, board))
        db.with_write(bind)
        out = self._start("c")
        self.assertFalse(out["ok"], out)
        self.assertEqual(self.board.tool_args("kanban_create"), [])
        self.assertIn("more than one board", out["reason"] + " ".join(out.get("gaps") or []))


if __name__ == "__main__":
    unittest.main()
