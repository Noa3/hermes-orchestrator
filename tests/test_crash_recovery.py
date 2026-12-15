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
from datetime import datetime, timedelta, timezone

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


class CrashAfterTheHostCreated(CrashRecovery):
    """The window the ledger alone cannot close: the card exists, nothing of ours says so.

    The process died after ``kanban_create`` returned and before ``_settle`` committed. Left behind: a
    ledger claim still ``started``, an intent still ``planned``, no binding — and a real card on the board.
    A retry may legitimately reach the host again (our ledger cannot know the card exists); what must hold
    is that the host is asked with the *same* key, so it returns that card instead of making a second
    one. The host is modelled with its real rule (``FakeBoard.model_kanban_idempotency``) and the tests
    count cards on the board, not calls.

    The inherited tests run here too, against the modelled host — they must hold there as well.
    """

    def setUp(self) -> None:
        super().setUp()
        self.board.assignees = ["coder", "reviewer"]
        self.board.model_kanban_idempotency()

    def _create_as(self, *, assignee: str, op_id: str | None = None) -> dict:
        return actions.create_tasks(
            self.workflow_id, origin=actions.Origin.ui(rpc="create_tasks", confirmed=True),
            node_ids=["n1"], assignees={"n1": assignee}, op_id=op_id)

    def _die_after_the_host_created(self, *, stale: bool, just_now: bool = False) -> None:
        # Not stale: the process died a few minutes ago — past the node's reservation lease (another op key may
        # create again), inside the stale window (the same op key is still in flight). Just now: inside the lease.
        if stale:
            claimed_at = "2026-01-01T00:00:00+00:00"
        elif just_now:
            claimed_at = model.utc_now()
        else:
            claimed_at = (datetime.now(timezone.utc) - timedelta(seconds=actions.RESERVATION_LEASE_S + 180)
                          ).replace(microsecond=0).isoformat()

        def run(conn):
            conn.execute("DELETE FROM node_task_binding WHERE workflow_id = ? AND node_id = 'n1'",
                         (self.workflow_id,))
            conn.execute("UPDATE idempotency_key SET state = 'started', result = NULL, completed_at = NULL,"
                         " created_at = ? WHERE state = 'done'", (claimed_at,))
            conn.execute("UPDATE node_task_intent SET status = 'planned', kanban_task_id = NULL"
                         " WHERE workflow_id = ?", (self.workflow_id,))
        db.with_write(run)

    def _bound_task(self) -> str | None:
        row = self.conn.execute("SELECT kanban_task_id FROM node_task_binding WHERE workflow_id = ?"
                                " AND node_id = 'n1'", (self.workflow_id,)).fetchone()
        return str(row["kanban_task_id"]) if row else None

    def _keys_sent(self) -> set:
        return {a.get("idempotency_key") for a in self.board.tool_args("kanban_create")}

    def test_another_assignee_after_a_crash_gets_the_card_that_already_exists(self):
        first = self._create_as(assignee="coder")
        card = first["created"][0]["task_id"]
        self._die_after_the_host_created(stale=False)

        again = self._create_as(assignee="reviewer")

        self.assertEqual(len(self.board.cards), 1, "a second card was created for the same node")
        self.assertEqual(len(self._keys_sent()), 1, "the retry asked the host with a different key")
        self.assertEqual(self._bound_task(), card)
        self.assertTrue(any("earlier attempt" in g for g in again.get("gaps", [])),
                        "the person must be told this may be the earlier attempt's card")

    def test_a_caller_with_its_own_fresh_op_id_gets_the_same_card(self):
        first = self._create_as(assignee="coder", op_id="op-a")
        card = first["created"][0]["task_id"]
        self._die_after_the_host_created(stale=False)

        self._create_as(assignee="coder", op_id="op-b")

        self.assertEqual(len(self.board.cards), 1)
        self.assertEqual(self._bound_task(), card)

    def test_after_the_stale_window_the_same_click_reclaims_and_binds_the_existing_card(self):
        first = self._create_as(assignee="coder")
        card = first["created"][0]["task_id"]
        self._die_after_the_host_created(stale=True)

        again = self._create_as(assignee="coder")

        self.assertEqual(len(self.board.tool_args("kanban_create")), 2, "the stale claim was not reclaimed")
        self.assertEqual(len(self.board.cards), 1)
        self.assertEqual(self._bound_task(), card)
        self.assertTrue(again["ok"], again)

    def test_the_earlier_attempt_is_closed_so_the_reconciler_does_not_chase_it(self):
        self._create_as(assignee="coder")
        self._die_after_the_host_created(stale=False)
        self._create_as(assignee="reviewer")

        rows = self.conn.execute("SELECT status FROM node_task_intent WHERE workflow_id = ? AND node_id = 'n1'"
                                 " ORDER BY created_at", (self.workflow_id,)).fetchall()
        self.assertEqual(sorted(r["status"] for r in rows), ["bound", "superseded"])
        open_claims = self.conn.execute("SELECT COUNT(*) AS n FROM idempotency_key WHERE state = 'started'"
                                        ).fetchone()["n"]
        self.assertEqual(open_claims, 0, "the dead attempt's claim was left open")

    def test_right_after_a_crash_another_key_waits_for_the_lease_and_sends_nothing(self):
        # A live attempt and one that died a moment ago look the same; the node is held either way.
        self._create_as(assignee="coder", op_id="op-a")
        self._die_after_the_host_created(stale=False, just_now=True)
        calls = len(self.board.tool_args("kanban_create"))

        again = self._create_as(assignee="coder", op_id="op-b")

        self.assertEqual(len(self.board.tool_args("kanban_create")), calls, "nothing reaches the host")
        self.assertEqual([s.get("kind") for s in again.get("skipped", [])], ["node_in_flight"], again)
        self.assertIn(f"{actions.RESERVATION_LEASE_S} s", again["skipped"][0]["reason"])
        self.assertEqual(len(self.board.cards), 1)

    def test_a_first_create_raises_no_false_alarm(self):
        out = self._create_as(assignee="coder")
        self.assertFalse(any("earlier attempt" in g for g in out.get("gaps", [])), out.get("gaps"))
        self.assertEqual(len(self.board.cards), 1)

    def test_the_key_the_host_sees_names_the_node_and_the_plan_not_the_click(self):
        self._create_as(assignee="coder", op_id="op-x")
        key = next(iter(self._keys_sent()))
        self.assertNotIn("op-x", key)
        self.assertEqual(key, actions.kanban_create_key(self.workflow_id, "n1", self._content_hash()))

    def _content_hash(self) -> str:
        row = self.conn.execute("SELECT content_hash FROM workflow_revision WHERE workflow_id = ?"
                                " ORDER BY revision DESC LIMIT 1", (self.workflow_id,)).fetchone()
        return str(row["content_hash"])


if __name__ == "__main__":
    unittest.main()
