"""Why this bot (1.0.0 R5): the inspector says, per step, who does it and on what evidence — the person's or agent's
recorded choice, the plan's own assignment, the bot's role as the settings state it, and whether the allowed list
admits it. Only stored facts; nothing is inferred about a bot's skills."""

from __future__ import annotations

import unittest

from _support import ActionCase, actions, db, settings, views
from orchestrator.actions import Origin

UI = Origin.ui(rpc="test", confirmed=True)
PLAN = {"nodes": [{"id": "write", "type": "task", "title": "Write", "assignee": "coder"},
                  {"id": "check", "type": "review", "title": "Check"},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "write", "target": "check"}, {"source": "check", "target": "end"}]}


class WhyThisBot(ActionCase):

    def setUp(self) -> None:
        super().setUp()
        self.board.assignees = ["coder", "vela"]
        self.wid = actions.define_workflow(origin=UI, key="why", graph=PLAN)["workflow_id"]

    def why(self, node_id: str) -> dict:
        detail = views.workflow_detail(self.wid)
        return detail["why_agent"][node_id]

    def test_a_planned_assignee_says_the_plan_chose_it(self) -> None:
        why = self.why("write")
        self.assertEqual((why["assignee"], why["source"]), ("coder", "plan"))
        self.assertIsNone(why["role"])
        self.assertTrue(why["allowed"])

    def test_a_persons_choice_says_who_chose_and_on_which_revision(self) -> None:
        out = actions.assign_agent(origin=UI, workflow_id=self.wid, node_id="check", assignee="vela")
        self.assertTrue(out["ok"], out)
        why = self.why("check")
        self.assertEqual((why["assignee"], why["source"], why["chosen_by"], why["revision"]), ("vela", "choice", "user", 1))

    def test_the_role_comes_from_the_settings_line_for_that_bot(self) -> None:
        self.assertTrue(settings.write(origin=UI, key="agent_roles", value="coder: C# and the build\nvela: review lane")["ok"])
        self.assertEqual(self.why("write")["role"], "C# and the build")

    def test_a_bot_outside_the_allowed_list_is_said_to_be_outside_it(self) -> None:
        self.assertTrue(settings.write(origin=UI, key="allowed_agents", value=["vela"])["ok"])
        why = self.why("write")
        self.assertFalse(why["allowed"])
        self.assertEqual(why["allowed_list"], ["vela"])

    def test_a_step_nobody_was_given_says_so(self) -> None:
        why = self.why("check")
        self.assertEqual((why["assignee"], why["source"]), (None, "none"))

    def test_control_nodes_have_no_entry(self) -> None:
        self.assertNotIn("end", views.workflow_detail(self.wid)["why_agent"])


if __name__ == "__main__":
    unittest.main()
