"""Which agent is calling decides how far it may reach (roadmap 1.0.2, security audit § 7).

A planning agent the orchestrator started is bound to its project (``test_planning_scope``). Two more kinds of agent
session reach the plugin's tools and were not bound at all:

* a **Kanban worker** — the dispatcher marks its interpreter with the card it owns (``HERMES_KANBAN_TASK``) and its
  session's launch source is ``kanban`` (``hermes_cli.plugin_session.session_source``). A worker acts only inside the plan its card belongs to;
  a worker on a card no plan of ours bound may read, not act. Text a worker read (a file, a web page, another card)
  must not be able to steer it into another project.
* a **delegated child** — an agent another agent started (``hermes_cli.plugin_session.in_delegated_child``). It answers its parent,
  carries no project of its own, and loses the worker identity on the way down; it may read, not act.

An ordinary chat with the orchestrator bot is a person's conversation and stays governed by the plan's autonomy mode
alone (SECURITY.md says where that boundary is). Reads are never narrowed.
"""
from __future__ import annotations

import json
import os
import unittest
from unittest import mock

from _support import ActionCase, actions, tools
from orchestrator.actions import Origin

WORKER_ENV = ("HERMES_KANBAN_TASK", "HERMES_KANBAN_BOARD", "HERMES_DELEGATED_CHILD_CONTEXT")


def as_worker(task_id: str, board: str = "default"):
    return mock.patch.dict(os.environ, {"HERMES_KANBAN_TASK": task_id, "HERMES_KANBAN_BOARD": board})


def as_delegated_child():
    return mock.patch.dict(os.environ, {"HERMES_DELEGATED_CHILD_CONTEXT": "1"})


class AgentScope(ActionCase):

    def setUp(self) -> None:
        # Snapshot the environment before ActionCase points the data directory at its scratch copy, so the cleanup
        # restores what the next test module expects (a snapshot taken after it leaked the scratch path onward).
        clean = mock.patch.dict(os.environ, {})
        clean.start()
        self.addCleanup(clean.stop)
        for key in WORKER_ENV:  # a suite run from inside a worker or a delegated child must not change the answers
            os.environ.pop(key, None)
        super().setUp()
        self.mine = self.make_workflow(key="plan-a", mode="autonomous", bindings={"n1": "t-1"})
        self.other = self.make_workflow(key="plan-b", mode="autonomous", bindings={"n1": "t-2"})

    def comment(self, wid: str) -> dict:
        return actions.handoff(wid, origin=Origin.tool(tool="orchestrator_handoff", session_id="worker-sess"),
                               kind="comment", node_id="n1", body="note")

    def test_an_ordinary_session_is_governed_by_the_mode_alone(self) -> None:
        self.assertTrue(self.comment(self.other)["ok"], "an ordinary chat in an autonomous plan may hand off")

    def test_a_worker_acts_in_its_own_plan(self) -> None:
        with as_worker("t-1"):
            out = self.comment(self.mine)
        self.assertTrue(out["ok"], out["reason"])

    def test_a_worker_may_not_reach_into_another_plan(self) -> None:
        with as_worker("t-1"):
            out = self.comment(self.other)
            created = actions.create_tasks(self.other, origin=Origin.tool(tool="orchestrator_create_tasks"),
                                           node_ids=["n2"], assignees={"n2": "coder"})
        for refused in (out, created):
            self.assertFalse(refused["ok"])
            self.assertIn("Kanban worker on card 't-1'", refused["reason"])
        self.assertEqual(self.board.tool_args("kanban_comment"), [])
        self.assertEqual(self.board.tool_args("kanban_create"), [])

    def test_a_worker_on_a_card_no_plan_bound_may_not_act_at_all(self) -> None:
        with as_worker("t-elsewhere"):
            out = self.comment(self.mine)
        self.assertFalse(out["ok"])
        self.assertIn("no plan of this plugin bound", out["reason"])

    def test_a_worker_may_not_start_a_new_plan(self) -> None:
        graph = {"nodes": [{"id": "x", "type": "task", "title": "X", "assignee": "coder"},
                           {"id": "end", "type": "terminal", "title": "Done"}],
                 "edges": [{"source": "x", "target": "end"}]}
        with as_worker("t-1"):
            out = actions.define_workflow(origin=Origin.tool(tool="orchestrator_define_workflow"), key="plan-new",
                                          graph=graph)
        self.assertFalse(out["ok"])
        self.assertIn("Kanban worker", out["reason"])

    def test_a_delegated_child_may_read_but_not_act(self) -> None:
        with as_delegated_child():
            out = self.comment(self.mine)
            status = json.loads(tools.status_handler({}))
        self.assertFalse(out["ok"])
        self.assertIn("another agent started", out["reason"])
        self.assertTrue(status.get("ok"), "reads are never narrowed")

    def test_a_worker_or_a_child_cannot_run_the_advisor_for_every_plan(self) -> None:
        for scope in (as_worker("t-1"), as_delegated_child()):
            with scope:
                out = json.loads(tools.advisor_sweep_handler({}))
            self.assertFalse(out["ok"], out)
            self.assertIn("every plan", out["reason"])

    def test_a_kanban_session_that_names_no_card_may_not_act(self) -> None:
        with mock.patch.object(actions, "_calling_agent", return_value=("worker", None)):
            out = self.comment(self.mine)
        self.assertFalse(out["ok"])
        self.assertIn("names no card", out["reason"])

    def test_the_refusal_is_on_record(self) -> None:
        with as_worker("t-1"):
            self.comment(self.other)
        self.assertEqual(self.board.calls, [])


if __name__ == "__main__":
    unittest.main()
