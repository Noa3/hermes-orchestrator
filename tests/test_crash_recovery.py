"""The acceptance criterion the goal names in one sentence: no double execution after a restart.

The idempotency layer already exists (`_claim` / `_settle`, `idempotency_key`, `node_task_intent`), and
`create_tasks` passes its op id to the host as `idempotency_key`. What was never proven is the property a
restart depends on: **the same create, asked twice, produces one card.**

This file is a proof, not new architecture. Two cases:

* the caller repeats the call with the same ``op_id`` — the second must not reach the host at all, and
  must say it was a replay;
* the process died *between* the claim and the settle, so the key is still ``started``. A fresh process
  must refuse to guess rather than dispatch a second card: an unknown outcome is not a licence to retry.

A timeout is not evidence that nothing happened (REQUIREMENTS.md § 20), so neither case is allowed to
"helpfully" create the task again.
"""

import os
import shutil
import tempfile
import unittest

from _support import actions, db, events, kanban_view, model, store  # noqa: F401  (actions first)
from _support import FakeBoard


class CrashRecovery(unittest.TestCase):
    """One private database and one fake board per test, so call counts mean what they say."""

    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-crash-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.conn = db.connect(create=True)
        self.board = FakeBoard()
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.clear_handles)
        self.workflow_id = self._make_workflow()

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    def _make_workflow(self) -> str:
        """The smallest runnable plan: one task node and one terminal, stored as revision 1."""
        graph = model.Graph(
            nodes=(model.Node(id="n1", type="task", title="Do the thing"),
                   model.Node(id="end", type="terminal", title="Done")),
            edges=(model.Edge(source="n1", target="end"),),
        )

        def seed(conn):
            wid = store.ensure_workflow(conn, key="wf-crash", title="Crash test",
                                        board="default")["id"]
            store.put_revision(conn, wid, graph, base_revision=0, actor="tester")
            return wid

        return str(db.with_write(seed))

    def _create(self, *, op_id: str) -> dict:
        return actions.create_tasks(
            self.workflow_id,
            origin=actions.Origin.ui(rpc="create_tasks", confirmed=True),
            node_ids=["n1"], assignees={"n1": "coder"}, op_id=op_id)

    def test_the_same_op_id_never_dispatches_a_second_create(self):
        first = self._create(op_id="op-1")
        self.assertEqual(len(self.board.tool_args("kanban_create")), 1, first)

        second = self._create(op_id="op-1")
        self.assertEqual(len(self.board.tool_args("kanban_create")), 1,
                         "the host was called a second time for the same op id")
        self.assertEqual(second.get("created", []), [], second)
        # The engine refuses earlier than the ledger here: the node is already bound, which is the
        # stronger guard. What matters is that no second card exists, not which door said no.
        self.assertIn("already bound", second.get("reason", ""), second)

    def test_a_lost_binding_with_an_intact_ledger_replays_instead_of_recreating(self):
        """The crash case the ledger exists for: the host created the card, we never bound it.

        Reproduced by removing the binding row and keeping the ledger — exactly the state a process that
        died between ``kanban_create`` and ``_settle`` would leave behind.
        """
        self._create(op_id="op-2")
        db.with_write(lambda conn: conn.execute(
            "DELETE FROM node_task_binding WHERE workflow_id = ? AND node_id = 'n1'",
            (self.workflow_id,)))
        dispatched_before = len(self.board.tool_args("kanban_create"))

        again = self._create(op_id="op-2")

        self.assertEqual(len(self.board.tool_args("kanban_create")), dispatched_before,
                         "the ledger knew this create was done and it dispatched again")
        self.assertEqual(again.get("created", []), [], again)
        kinds = [entry.get("kind") for entry in again.get("skipped", [])]
        self.assertIn("replay", kinds, again)

    def test_an_in_flight_claim_is_refused_rather_than_retried(self):
        """The other half of a restart: the key was claimed and never settled.

        Reaching into the ledger is the only way to reproduce it honestly — no test can kill this process
        between two statements. What must hold is that a fresh call does not dispatch again.
        """
        self._create(op_id="op-3")
        db.with_write(lambda conn: conn.execute(
            "UPDATE idempotency_key SET state = 'started', result = NULL, completed_at = NULL,"
            " created_at = ? WHERE op_id = ?", (model.utc_now(), "op-3:n1")))
        db.with_write(lambda conn: conn.execute(
            "DELETE FROM node_task_binding WHERE workflow_id = ? AND node_id = 'n1'",
            (self.workflow_id,)))
        dispatched_before = len(self.board.tool_args("kanban_create"))

        again = self._create(op_id="op-3")

        self.assertEqual(len(self.board.tool_args("kanban_create")), dispatched_before,
                         "an unresolved claim must not be retried as if nothing had happened")
        self.assertEqual(again.get("created", []), [], again)

    def test_a_new_op_id_cannot_duplicate_a_bound_node(self):
        """Guard rail: the protection is the binding as well as the ledger.

        A caller that loses its op id still cannot create the same card twice.
        """
        self._create(op_id="op-4")
        dispatched_before = len(self.board.tool_args("kanban_create"))

        other = self._create(op_id="op-5")

        self.assertEqual(len(self.board.tool_args("kanban_create")), dispatched_before,
                         "a freshly bound node was created a second time")
        self.assertEqual(other.get("created", []), [], other)
        self.assertFalse(other.get("ok"), other)


if __name__ == "__main__":
    unittest.main()
