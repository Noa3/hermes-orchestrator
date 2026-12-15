"""Recovery that is performed, not only proposed (REQUIREMENTS 38.16): a step Hermes' failure breaker parked is
tried again through the host's own `kanban_unblock` — bounded by the recovery budget for agents, always open to a
person's confirmed click, counted either way, and escalated (refused with the reason) when the budget is spent."""

from __future__ import annotations

import os
import shutil
import tempfile
import unittest

import json

from _support import FakeBoard, actions, advisor, db, policy, rpc, tools, version

UI = actions.Origin.ui(rpc="test", confirmed=True)
AGENT = actions.Origin.tool(tool="orchestrator_retry_step")
PLAN = {"nodes": [{"id": "write", "type": "task", "title": "Write", "assignee": "coder"},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "write", "target": "end"}]}


class RecoveryCase(unittest.TestCase):
    """A plan with one step whose card Hermes' failure breaker parked, on a fake board."""

    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-recovery-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        db.connect(create=True).close()
        self.board = FakeBoard(assignees=("coder",), tasks=[])
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.set_handles, dispatch=None)
        self.wid = actions.define_workflow(origin=UI, key="rec", graph=PLAN)["workflow_id"]
        actions.create_tasks(self.wid, origin=UI, node_ids=["write"], assignees={"write": "coder"})
        self.park()
        self.board.calls.clear()

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def park(self, *, status="blocked", block_kind=None, failures=2) -> None:
        """The card as Hermes' failure breaker leaves it: blocked, no block kind, failures counted."""
        self.board.tasks[:] = [{"id": "t-9", "title": "Write", "assignee": "coder", "status": status,
                                "block_kind": block_kind, "consecutive_failures": failures, "session_id": None}]

    def recovery_rows(self) -> list:
        conn = db.connect()
        try:
            return conn.execute("SELECT node_id, kanban_task_id, recovery, evidence FROM attempt"
                                " WHERE workflow_id = ? AND recovery = 1", (self.wid,)).fetchall()
        finally:
            conn.close()


class RetryStep(RecoveryCase):

    def test_a_parked_step_is_tried_again_through_kanban_unblock_and_counted(self) -> None:
        out = actions.retry_step(self.wid, origin=UI, node_id="write")
        self.assertTrue(out["ok"], out.get("reason"))
        self.assertEqual(self.board.tool_args("kanban_unblock"), [{"board": "default", "task_id": "t-9"}])
        self.assertEqual(len(self.recovery_rows()), 1, "the recovery budget now counts it")
        conn = db.connect()
        try:
            budget = advisor.recovery_budget(conn, self.wid, limits=policy.Limits())
            self.assertEqual(budget["used"], 1)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM event WHERE type = 'orchestrator.recovery.retried'")
                             .fetchone()[0], 1)
        finally:
            conn.close()

    def test_an_agent_without_a_declared_allowance_retries_nothing(self) -> None:
        actions.set_policy(origin=UI, workflow_id=self.wid, mode="autonomous")
        out = actions.retry_step(self.wid, origin=AGENT, node_id="write")
        self.assertFalse(out["ok"])
        self.assertIn("max_automatic_retries=0", out["reason"])
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])

    def test_an_agent_gets_one_retry_per_step_and_cause_then_it_escalates(self) -> None:
        # The plan allows one automatic retry for this step (the node's own allowance; default 0).
        allowing = {"nodes": [dict(PLAN["nodes"][0], max_automatic_retries=1), PLAN["nodes"][1]], "edges": PLAN["edges"]}
        self.assertTrue(actions.define_workflow(origin=UI, key="rec", graph=allowing)["ok"])
        store_mode = actions.set_policy(origin=UI, workflow_id=self.wid, mode="autonomous")
        self.assertTrue(store_mode["ok"], store_mode.get("reason"))
        first = actions.retry_step(self.wid, origin=AGENT, node_id="write")
        self.assertTrue(first["ok"], first.get("reason"))
        self.park()
        second = actions.retry_step(self.wid, origin=AGENT, node_id="write")
        self.assertFalse(second["ok"])
        self.assertIn("one automatic recovery", second["reason"])
        self.assertEqual(len(self.board.tool_args("kanban_unblock")), 1, "no second unblock: loop prevention")
        # The person is where it escalates to: a confirmed click still goes through, and is counted.
        mine = actions.retry_step(self.wid, origin=UI, node_id="write")
        self.assertTrue(mine["ok"], mine.get("reason"))
        self.assertEqual(len(self.recovery_rows()), 2)

    def test_in_manual_mode_an_agent_cannot_retry_and_a_person_must_confirm(self) -> None:
        self.assertFalse(actions.retry_step(self.wid, origin=AGENT, node_id="write")["ok"])
        unconfirmed = actions.Origin.ui(rpc="test")
        self.assertFalse(actions.retry_step(self.wid, origin=unconfirmed, node_id="write")["ok"])
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])

    def test_nothing_to_retry_while_hermes_is_still_trying_or_after_it_finished(self) -> None:
        for status in ("ready", "running", "done"):
            self.park(status=status, failures=0)
            out = actions.retry_step(self.wid, origin=UI, node_id="write")
            self.assertFalse(out["ok"], status)
            self.assertIn(status, out["reason"])
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])

    def test_a_card_waiting_for_an_answer_is_answered_not_retried(self) -> None:
        self.park(block_kind="needs_input", failures=0)
        out = actions.retry_step(self.wid, origin=UI, node_id="write")
        self.assertFalse(out["ok"])
        self.assertIn("needs_input", out["reason"])
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])

    def test_a_paused_plan_retries_nothing(self) -> None:
        self.assertTrue(actions.set_pause(self.wid, origin=UI, paused=True)["ok"])
        self.assertFalse(actions.retry_step(self.wid, origin=UI, node_id="write")["ok"])
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])

    def test_a_refused_unblock_spends_nothing(self) -> None:
        self.board.replies["kanban_unblock"] = {"ok": False, "error": "could not unblock t-9 (not blocked or unknown)"}
        out = actions.retry_step(self.wid, origin=UI, node_id="write")
        self.assertFalse(out["ok"])
        self.assertIn("not blocked", out["reason"])
        self.assertEqual(self.recovery_rows(), [])

    def test_the_open_attention_item_for_the_step_is_resolved_by_it(self) -> None:
        def raise_item(conn):
            return actions.open_attention(conn, workflow_id=self.wid, node_id="write", kanban_task_id="t-9",
                                          cause_class=advisor.CAUSE_FAILED_ATTEMPT, problem="An attempt failed.",
                                          observed_cause="consecutive_failures=2")
        item_id, _ = db.with_write(raise_item)
        self.assertTrue(actions.retry_step(self.wid, origin=UI, node_id="write")["ok"])
        conn = db.connect()
        try:
            row = conn.execute("SELECT state, resolution FROM attention WHERE id = ?", (item_id,)).fetchone()
        finally:
            conn.close()
        self.assertEqual(row["state"], "resolved")
        self.assertIn("tried again", row["resolution"])



class AutomaticRecovery(RecoveryCase):
    """The advisor performs the recovery it used to only propose (REQUIREMENTS § 11, A14): a sweep that finds a
    card Hermes' failure breaker parked tries it again through the same door a person uses — but only where the
    plan allows it (a step's declared ``max_automatic_retries``, a mode that is not Manual), once per step and
    cause, within the plan's cap. Anything else is escalated: an open Needs Attention item that says why the
    advisor did not act, and no Kanban write."""

    ALLOWING = {"nodes": [dict(PLAN["nodes"][0], max_automatic_retries=1), PLAN["nodes"][1]], "edges": PLAN["edges"]}

    def allow(self, mode: str = "autonomous") -> None:
        self.assertTrue(actions.define_workflow(origin=UI, key="rec", graph=self.ALLOWING)["ok"])
        self.assertTrue(actions.set_policy(origin=UI, workflow_id=self.wid, mode=mode)["ok"])
        self.board.calls.clear()

    def open_items(self) -> list:
        conn = db.connect()
        try:
            return [dict(r) for r in conn.execute(
                "SELECT id, cause_class, problem, recommendation FROM attention WHERE workflow_id = ? AND state = 'open'",
                (self.wid,)).fetchall()]
        finally:
            conn.close()

    def test_a_sweep_retries_a_parked_step_the_plan_allows_and_counts_it(self) -> None:
        self.allow()
        out = advisor.sweep_now(workflow_id=self.wid, trigger="ui")
        self.assertEqual(self.board.tool_args("kanban_unblock"), [{"board": "default", "task_id": "t-9"}])
        performed = [r for r in out["recoveries"] if r["performed"]]
        self.assertEqual([(r["node_id"], r["action"]) for r in performed], [("write", "retry_step")])
        self.assertEqual(len(self.recovery_rows()), 1, "the budget is spent by what was performed")
        conn = db.connect()
        try:
            actor = conn.execute("SELECT actor FROM event WHERE type = 'orchestrator.recovery.retried'").fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(actor, "advisor", "the log says who acted")

    def test_the_same_failure_again_is_not_retried_in_a_loop_it_escalates(self) -> None:
        self.allow()
        advisor.sweep_now(workflow_id=self.wid, trigger="ui")
        self.park()  # it failed again
        out = advisor.sweep_now(workflow_id=self.wid, trigger="ui")
        self.assertEqual(len(self.board.tool_args("kanban_unblock")), 1, "one retry per step and cause")
        held = [r for r in out["recoveries"] if not r["performed"]]
        self.assertEqual([r["node_id"] for r in held], ["write"])
        self.assertIn("one automatic recovery", held[0]["reason"])
        items = self.open_items()
        self.assertEqual(len(items), 1, items)
        self.assertIn("one automatic recovery", items[0]["recommendation"] or items[0]["problem"])
        # a third sweep repeats nothing: no new item, no new write
        advisor.sweep_now(workflow_id=self.wid, trigger="ui")
        self.assertEqual(len(self.open_items()), 1)
        self.assertEqual(len(self.board.tool_args("kanban_unblock")), 1)

    def test_manual_mode_never_acts_on_its_own(self) -> None:
        self.allow(mode="manual")
        out = advisor.sweep_now(workflow_id=self.wid, trigger="ui")
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])
        self.assertTrue(all(not r["performed"] for r in out["recoveries"]))
        self.assertEqual(len(self.open_items()), 1, "the person is told instead")

    def test_a_step_without_a_declared_allowance_is_left_to_the_person(self) -> None:
        self.assertTrue(actions.set_policy(origin=UI, workflow_id=self.wid, mode="autonomous")["ok"])
        self.board.calls.clear()
        advisor.sweep_now(workflow_id=self.wid, trigger="ui")
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])
        self.assertIn("max_automatic_retries=0", self.open_items()[0]["recommendation"] or "")

    def test_a_card_waiting_for_an_answer_is_never_retried_by_the_advisor(self) -> None:
        self.allow()
        self.park(block_kind="needs_input", failures=0)
        advisor.sweep_now(workflow_id=self.wid, trigger="ui")
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])

    def test_a_paused_plan_is_not_recovered(self) -> None:
        self.allow()
        self.assertTrue(actions.set_pause(self.wid, origin=UI, paused=True)["ok"])
        self.board.calls.clear()
        out = advisor.sweep_now(workflow_id=self.wid, trigger="ui")
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])
        self.assertEqual([r for r in out["recoveries"] if r["performed"]], [])

    def test_a_read_only_sweep_performs_nothing(self) -> None:
        self.allow()
        conn = db.connect()
        try:
            out = advisor.run_sweep(conn, workflow_id=self.wid, apply=False)
        finally:
            conn.close()
        self.assertNotIn("recoveries", out)
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])


class TheCheckHasHandles(RecoveryCase):
    """The sweep had no handle: `advisor_run` existed, nothing pressed it, and the scheduled job only read the status.
    Now the pane's "Check now" and the scheduled job's one tool both run it, and both answer in the shape every other
    write answers in, so the pane can show what was done."""

    ALLOWING = AutomaticRecovery.ALLOWING
    allow = AutomaticRecovery.allow

    def test_check_now_answers_like_every_write_and_reports_the_recoveries(self) -> None:
        self.allow()
        out = rpc.advisor_run_handler({"workflow_id": self.wid, "confirmed": True})
        self.assertTrue(out["ok"], out)
        # The gateway JSON-encodes the answer; a sweep once carried a Honesty object and could never reach the pane.
        self.assertEqual(json.loads(json.dumps(out))["action"], "advisor_run")
        self.assertIn("1 step(s) tried again", out["reason"])
        self.assertEqual([r["node_id"] for r in out["effect"]["recoveries"] if r["performed"]], ["write"])
        self.assertEqual(out["effect"]["kanban_writes"], "1 kanban_unblock call(s)")
        last = rpc.advisor_handler({"workflow_id": self.wid})["last_sweep"]
        self.assertEqual(last["summary"]["recoveries_performed"], 1, "the last check says what it did")

    def test_an_unconfirmed_check_is_refused_in_the_same_shape(self) -> None:
        out = rpc.advisor_run_handler({"workflow_id": self.wid})
        self.assertFalse(out["ok"])
        self.assertEqual(out["action"], "advisor_run")
        self.assertEqual(self.board.tool_args("kanban_unblock"), [])

    def test_the_scheduled_job_has_one_tool_that_runs_the_check(self) -> None:
        self.allow()
        self.assertIn(version.TOOL_ADVISOR_SWEEP, version.TOOL_NAMES)
        handler = next(h for name, _schema, h in tools.TOOLS if name == version.TOOL_ADVISOR_SWEEP)
        out = json.loads(handler({}, session_id="cron-session"))
        self.assertTrue(out["ok"], out)
        self.assertEqual(len(self.board.tool_args("kanban_unblock")), 1)
        conn = db.connect()
        try:
            source = conn.execute("SELECT source FROM event WHERE type = ? ORDER BY id DESC LIMIT 1",
                                  (advisor.EVENT_SWEEP,)).fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(source, "cron", "the log says the schedule looked, not a person")

    def test_the_job_prompt_calls_that_tool_and_nothing_that_writes_on_its_own(self) -> None:
        prompt = advisor.ADVISOR_JOB_PROMPT
        self.assertIn(version.TOOL_ADVISOR_SWEEP, prompt)
        self.assertIn("exactly once", prompt)
        self.assertIn("do not create, edit, reassign or dispatch", prompt.lower())


if __name__ == "__main__":
    unittest.main()
