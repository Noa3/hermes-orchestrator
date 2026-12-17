"""Hermes' own approval for the writes an ordinary chat asks for (M102-12, Noa3's decision 2026-12-17).

An ordinary chat with the orchestrator bot reaches this plugin's write tools with the chat's authority, and a model
that read a worker's text cannot be told apart from a person's instruction (SECURITY.md). Hermes can put any tool
call in front of its own human-approval gate — the one a dangerous shell command meets — when a ``pre_tool_call``
hook answers ``{"action": "approve"}`` (hermes_cli/plugins.py ``_get_pre_tool_call_directive_details``). The
orchestrator asks for exactly that:

* for its write tools only — reads never ask;
* only when an ordinary chat calls — not the planning agent a person's *Plan & build* started, not a Kanban
  worker or a delegated child (narrowed by the plugin itself), not a cron run (the scheduled advisor; cron is
  governed by Hermes' own ``approvals.cron_mode``);
* not when the plugin would refuse the call anyway because the plan's mode wants a person on the page — then the
  tool's own refusal says so, without a prompt first;
* and every doubt asks: a classification that fails is no reason to skip the person.
"""
from __future__ import annotations

import os
import unittest
from unittest import mock

import json

from _support import ActionCase, actions, rpc
from orchestrator.actions import Origin
from orchestrator import chat_gate, version

WRITE = (version.TOOL_DEFINE_WORKFLOW, version.TOOL_CREATE_TASKS, version.TOOL_HANDOFF,
         version.TOOL_REPLY_ATTENTION, version.TOOL_RETRY_STEP, version.TOOL_ADVISOR_SWEEP)
READ = (version.TOOL_READ_STATUS, version.TOOL_READ_EVENTS, version.TOOL_VALIDATE_REVISION, version.TOOL_RECONCILE)
AGENT_ENV = ("HERMES_KANBAN_TASK", "HERMES_KANBAN_BOARD", "HERMES_DELEGATED_CHILD_CONTEXT")


class Ctx:
    """The two things the gate takes from ``ctx``: a hook registrar and the cron run executing now."""

    def __init__(self, cron=None) -> None:
        self.hooks: list[tuple[str, object]] = []
        self.cron = cron

    def register_hook(self, name, fn) -> None:
        self.hooks.append((name, fn))

    def current_cron_execution(self):
        return self.cron


class ChatGate(ActionCase):

    def setUp(self) -> None:
        clean = mock.patch.dict(os.environ, {})
        clean.start()
        self.addCleanup(clean.stop)
        for key in AGENT_ENV:
            os.environ.pop(key, None)
        super().setUp()
        self.ctx = Ctx()
        chat_gate.bind(self.ctx)
        self.addCleanup(chat_gate.bind, None)
        self.assisted = self.make_workflow(key="plan-assisted", mode="assisted", bindings={"n1": "t-1"})
        self.manual = self.make_workflow(key="plan-manual", mode="manual")
        self.autonomous = self.make_workflow(key="plan-auto", mode="autonomous", bindings={"n1": "t-2"})

    def ask(self, tool: str, args: dict | None = None, session_id: str = "chat-1"):
        return chat_gate.directive(tool_name=tool, args=args or {}, session_id=session_id)

    # --- what asks -----------------------------------------------------------------------------------------------

    def test_every_write_tool_from_an_ordinary_chat_asks_hermes(self) -> None:
        args = {version.TOOL_DEFINE_WORKFLOW: {"key": "k", "title": "Notes", "graph": {"nodes": [], "edges": []}},
                version.TOOL_CREATE_TASKS: {"workflow_id": self.assisted, "node_ids": ["n1"]},
                version.TOOL_HANDOFF: {"workflow_id": self.autonomous, "kind": "comment", "node_id": "n1", "body": "hi"},
                version.TOOL_REPLY_ATTENTION: {"attention_id": 7, "text": "use blue"},
                version.TOOL_RETRY_STEP: {"workflow_id": self.assisted, "node_id": "n1"},
                version.TOOL_ADVISOR_SWEEP: {}}
        for tool in WRITE:
            with self.subTest(tool=tool):
                out = self.ask(tool, args[tool])
                self.assertIsNotNone(out, f"{tool} from a chat went through without Hermes' approval")
                self.assertEqual(out["action"], "approve")
                self.assertEqual(out["rule_key"], f"hermes-orchestrator:{tool}")
                self.assertTrue(out["message"].startswith("Orchestrator: "), out["message"])

    def test_reads_and_other_plugins_tools_never_ask(self) -> None:
        for tool in (*READ, "terminal", "kanban_create", "write_file", ""):
            with self.subTest(tool=tool):
                self.assertIsNone(self.ask(tool, {"workflow_id": self.assisted}))

    def test_the_question_says_what_would_happen(self) -> None:
        made = self.ask(version.TOOL_CREATE_TASKS, {"workflow_id": self.assisted, "node_ids": ["n1", "n2"]})["message"]
        self.assertIn(self.assisted, made)
        self.assertIn("n1, n2", made)
        planned = self.ask(version.TOOL_DEFINE_WORKFLOW, {"key": "release-notes", "title": "Release notes",
                                                          "graph": {"nodes": [{"id": "a"}, {"id": "b"}], "edges": []}})
        self.assertIn("Release notes", planned["message"])
        self.assertIn("2 steps", planned["message"])
        answer = self.ask(version.TOOL_REPLY_ATTENTION, {"attention_id": 7, "text": "x" * 500})["message"]
        self.assertLessEqual(len(answer), 400, "the prompt quotes an answer, it does not reproduce it")

    def test_a_secret_in_the_arguments_never_reaches_the_prompt(self) -> None:
        out = self.ask(version.TOOL_REPLY_ATTENTION,
                       {"attention_id": 7, "text": "token sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789ABCD"})
        self.assertNotIn("abcdefghijklmnopqrstuvwxyz0123456789", out["message"])

    # --- who does not ask ----------------------------------------------------------------------------------------

    def test_the_planning_agent_a_person_started_does_not_ask(self) -> None:
        project = rpc.project_create_handler({"name": "Docs", "goal": "Write docs", "confirmed": True})
        pid = project["effect"]["project_id"]
        run = rpc.project_plan_start_handler({"project_id": pid, "confirmed": True})["effect"]["run_id"]
        rpc.project_plan_record_handler({"run_id": run, "state": "submitted", "session_id": "planner-9", "confirmed": True})
        self.assertIsNone(self.ask(version.TOOL_DEFINE_WORKFLOW, {"key": "k", "project_id": pid}, session_id="planner-9"))
        self.assertIsNotNone(self.ask(version.TOOL_DEFINE_WORKFLOW, {"key": "k"}, session_id="someone-else"))

    def test_a_kanban_worker_and_a_delegated_child_do_not_ask(self) -> None:
        with mock.patch.dict(os.environ, {"HERMES_KANBAN_TASK": "t-1"}):
            self.assertIsNone(self.ask(version.TOOL_HANDOFF, {"workflow_id": self.assisted, "kind": "comment"}))
        with mock.patch.dict(os.environ, {"HERMES_DELEGATED_CHILD_CONTEXT": "1"}):
            self.assertIsNone(self.ask(version.TOOL_HANDOFF, {"workflow_id": self.assisted, "kind": "comment"}))

    def test_a_cron_run_does_not_ask(self) -> None:
        self.ctx.cron = object()  # the scheduled advisor job firing
        self.assertIsNone(self.ask(version.TOOL_ADVISOR_SWEEP))

    def test_a_call_the_plugin_refuses_anyway_does_not_ask_first(self) -> None:
        # Manual: starting a plan's cards needs a person's confirmation on the page; the tool's refusal says so.
        self.assertIsNone(self.ask(version.TOOL_CREATE_TASKS, {"workflow_id": self.manual, "node_ids": ["n1"]}))
        self.assertIsNone(self.ask(version.TOOL_RETRY_STEP, {"workflow_id": self.manual, "node_id": "n1"}))
        # Assisted hands off only on a person's confirmation too.
        self.assertIsNone(self.ask(version.TOOL_HANDOFF, {"workflow_id": self.assisted, "kind": "comment"}))
        # Storing a draft plan is allowed in Manual, so it asks.
        self.assertIsNotNone(self.ask(version.TOOL_DEFINE_WORKFLOW, {"key": "k"}))

    def test_what_it_does_not_ask_about_the_tool_itself_refuses_for_want_of_a_person(self) -> None:
        # The other half of the rule above, against the real actions, so the gate cannot drift from them.
        tool = lambda name: Origin.tool(tool=name, session_id="chat-1")  # noqa: E731
        manual_card = self.make_workflow(key="plan-manual-bound", mode="manual", bindings={"n1": "t-9"})
        # The card as Hermes' failure breaker leaves it (tests/test_recovery.py park()), so retry reaches the policy.
        self.board.tasks[:] = [{"id": "t-9", "title": "Write", "assignee": "coder", "status": "blocked",
                                "block_kind": None, "consecutive_failures": 2, "session_id": None}]
        refusals = {
            "create_tasks / Manual": actions.create_tasks(self.manual, origin=tool(version.TOOL_CREATE_TASKS),
                                                          node_ids=["n1"], assignees={"n1": "coder"}),
            "retry_step / Manual": actions.retry_step(manual_card, origin=tool(version.TOOL_RETRY_STEP), node_id="n1"),
            "handoff / Assisted": actions.handoff(self.assisted, origin=tool(version.TOOL_HANDOFF), kind="comment",
                                                  node_id="n1", body="note"),
        }
        for case, out in refusals.items():
            with self.subTest(case=case):
                self.assertFalse(out["ok"], out)
                said = json.dumps(out)
                self.assertTrue("explicit_user_confirmation" in said or "person" in str(out.get("reason")), said)
                self.assertEqual(self.board.tool_args("kanban_create") + self.board.tool_args("kanban_unblock")
                                 + self.board.tool_args("kanban_comment"), [], f"{case} wrote to the board")

    # --- doubt asks ----------------------------------------------------------------------------------------------

    def test_a_classification_that_fails_asks(self) -> None:
        with mock.patch.object(chat_gate, "_caller", side_effect=RuntimeError("boom")):
            out = self.ask(version.TOOL_CREATE_TASKS, {"workflow_id": self.assisted})
        self.assertEqual(out["action"], "approve")

    def test_an_unknown_plan_asks(self) -> None:
        self.assertEqual(self.ask(version.TOOL_CREATE_TASKS, {"workflow_id": "wf_nope"})["action"], "approve")

    def test_the_hook_never_raises(self) -> None:
        hook = chat_gate.make_handler()
        with mock.patch.object(chat_gate, "directive", side_effect=RuntimeError("boom")):
            out = hook(tool_name=version.TOOL_CREATE_TASKS, args={}, session_id="s")
        self.assertEqual(out["action"], "approve", "a write the gate could not judge still asks")
        with mock.patch.object(chat_gate, "directive", side_effect=RuntimeError("boom")):
            self.assertIsNone(hook(tool_name="terminal", args={}, session_id="s"))

    # --- registration --------------------------------------------------------------------------------------------

    def test_it_registers_the_pre_tool_call_hook(self) -> None:
        ctx = Ctx()
        with mock.patch.object(chat_gate, "_valid_hooks", return_value=frozenset({"pre_tool_call"})):
            out = chat_gate.register_all(ctx)
        self.assertEqual(out["registered"], ["pre_tool_call"])
        self.assertEqual([name for name, _fn in ctx.hooks], ["pre_tool_call"])

    def test_a_host_without_the_hook_is_reported_not_hidden(self) -> None:
        ctx = Ctx()
        with mock.patch.object(chat_gate, "_valid_hooks", return_value=frozenset({"kanban_task_claimed"})):
            out = chat_gate.register_all(ctx)
        self.assertEqual(out["registered"], [])
        self.assertIn("pre_tool_call", out["skipped"][0]["hook"])
        self.assertEqual(ctx.hooks, [])

    def test_the_manifest_declares_the_hook(self) -> None:
        self.assertIn("pre_tool_call", version.CHAT_GATE_HOOKS)


if __name__ == "__main__":
    unittest.main()
