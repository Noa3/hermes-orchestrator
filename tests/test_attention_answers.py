"""Needs Attention answers § 12 (1.0.0 R8): besides problem, cause, what was tried, options and the recommendation,
each item says which steps wait on it — the step itself and every step after it in the plan that is not done — and
what happens once it is answered, as one of a fixed set of outcomes the pane words (never free text we invent)."""

from __future__ import annotations

import unittest

from _support import ActionCase, actions, db, views
from orchestrator.actions import Origin

UI = Origin.ui(rpc="test", confirmed=True)
PLAN = {"nodes": [{"id": "api", "type": "task", "title": "Network API", "assignee": "coder"},
                  {"id": "lobby", "type": "task", "title": "Lobby", "assignee": "coder"},
                  {"id": "join", "type": "merge", "title": "join"},
                  {"id": "tests", "type": "review", "title": "Integration tests", "assignee": "coder"},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "api", "target": "join"}, {"source": "lobby", "target": "join"},
                  {"source": "join", "target": "tests"}, {"source": "tests", "target": "end"}]}


class WhatWaitsAndWhatNext(ActionCase):

    def setUp(self) -> None:
        super().setUp()
        self.wid = actions.define_workflow(origin=UI, key="att", graph=PLAN)["workflow_id"]

    def raise_item(self, node_id, cause):
        return db.with_write(lambda conn: actions.open_attention(
            conn, workflow_id=self.wid, node_id=node_id, kanban_task_id=None, cause_class=cause,
            problem="p", observed_cause="o"))[0]

    def item(self, item_id):
        return next(i for i in views.attention(workflow_id=self.wid)["items"] if i["id"] == item_id)

    def test_the_step_and_every_unfinished_step_after_it_wait(self) -> None:
        item = self.item(self.raise_item("api", "needs_input"))
        self.assertEqual([s["node_id"] for s in item["waiting_steps"]], ["api", "tests"])
        self.assertEqual(item["waiting_steps"][1]["title"], "Integration tests")

    def test_a_step_already_done_is_not_said_to_wait(self) -> None:
        db.with_write(lambda conn: conn.execute(
            "INSERT INTO projection (workflow_id, node_id, kanban_task_id, kanban_status, lease_state, derived_state,"
            " basis, seen_at) VALUES (?, 'tests', 't-1', 'done', 'none', 'done', 'read', 'now')", (self.wid,)))
        item = self.item(self.raise_item("api", "needs_input"))
        self.assertEqual([s["node_id"] for s in item["waiting_steps"]], ["api"])

    def test_a_step_the_board_finished_does_not_wait_although_no_sweep_recorded_it(self) -> None:
        # The item sits on "lobby"; "api" (not after it) is irrelevant, "tests" is after it and the board finished it.
        self.board.model_kanban_idempotency()
        out = actions.create_tasks(self.wid, origin=UI, node_ids=["api", "lobby", "tests"],
                                   assignees={"api": "coder", "lobby": "coder", "tests": "coder"})
        self.assertTrue(out["ok"], out.get("reason"))
        bound = {b["node_id"]: b["kanban_task_id"] for b in views.workflow_detail(self.wid)["bindings"]}
        self.board.tasks.append({"id": bound["tests"], "title": "Integration tests", "assignee": "coder",
                                 "status": "done", "session_id": None})
        item = self.item(self.raise_item("lobby", "needs_input"))
        self.assertEqual([s["node_id"] for s in item["waiting_steps"]], ["lobby"])

    def test_what_happens_after_the_answer_follows_the_cause(self) -> None:
        cases = {"needs_input": "reply_resumes", "failed_attempt": "retry_or_change",
                 "blocked_too_long": "unblock_or_change", "apply_refused_by_validator": "fix_plan"}
        for cause, outcome in cases.items():
            self.assertEqual(self.item(self.raise_item("lobby", cause))["after_answer"], outcome, cause)

    def test_an_item_without_a_step_has_no_waiting_steps_and_a_generic_outcome(self) -> None:
        item = self.item(self.raise_item(None, "something_new"))
        self.assertEqual(item["waiting_steps"], [])
        self.assertEqual(item["after_answer"], "decide")


if __name__ == "__main__":
    unittest.main()
