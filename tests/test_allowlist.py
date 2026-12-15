"""Allowed agents (REQUIREMENTS 38.24 "allowlists", 38.5): which of Hermes' bots the orchestrator may give work to.

An empty list means every bot Hermes has (the default, so nothing changes for anyone who never sets it). A list is
enforced on the server wherever work gets an assignee — a stored plan (V14), a recorded agent choice, and each card
`create_tasks` is about to make, whatever chose its assignee (the start dialog, a stored choice or the plan) — so a
plan stored before the list changed, a planning agent or an imported file cannot route work past it. The planning
brief names the list so a planner plans inside it. A project can override the global list.
"""

from __future__ import annotations

import os
import shutil
import tempfile
import unittest

from _support import FakeBoard, actions, db, planning, settings, views

UI = actions.Origin.ui(rpc="test", confirmed=True)


def plan(assignee: str) -> dict:
    return {"nodes": [{"id": "a", "type": "task", "title": "Write", "assignee": assignee},
                      {"id": "end", "type": "terminal", "title": "Done"}],
            "edges": [{"source": "a", "target": "end"}]}


class AllowedAgents(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-allow-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        db.connect(create=True).close()
        self.board = FakeBoard(assignees=("alpha", "runa", "coder"), tasks=[])
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.set_handles, dispatch=None)

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def allow(self, names, project_id=None) -> dict:
        return settings.write(origin=UI, key="allowed_agents", value=names, project_id=project_id)

    # --- the setting ----------------------------------------------------------------------------------------
    def test_the_default_is_every_bot_and_a_list_is_checked(self) -> None:
        conn = db.connect()
        try:
            self.assertEqual(settings.value(conn, "allowed_agents"), [])
        finally:
            conn.close()
        self.assertTrue(self.allow(["alpha", "runa"])["ok"])
        for bad in ("alpha", ["alpha", "alpha"], ["../x"], ["Alpha"], [1], ["a"] * 65):
            self.assertFalse(self.allow(bad)["ok"], bad)

    # --- where work gets an assignee ---------------------------------------------------------------------------
    def test_a_plan_naming_a_bot_outside_the_list_is_not_stored(self) -> None:
        self.allow(["alpha"])
        refused = actions.define_workflow(origin=UI, key="p1", graph=plan("coder"))
        self.assertFalse(refused["ok"])
        self.assertIn("V14", refused["reason"])
        self.assertTrue(actions.define_workflow(origin=UI, key="p2", graph=plan("alpha"))["ok"])

    def test_without_a_list_any_bot_hermes_has_is_fine(self) -> None:
        self.assertTrue(actions.define_workflow(origin=UI, key="p3", graph=plan("coder"))["ok"])

    def test_a_project_overrides_the_global_list(self) -> None:
        self.allow(["alpha"])
        project = actions.create_project(origin=UI, name="P")["effect"]["project_id"]
        self.allow(["runa"], project_id=project)
        self.assertTrue(actions.define_workflow(origin=UI, key="in-p", graph=plan("runa"), project_id=project)["ok"])
        refused = actions.define_workflow(origin=UI, key="in-p2", graph=plan("alpha"), project_id=project)
        self.assertFalse(refused["ok"])
        self.assertIn("V14", refused["reason"])

    def test_an_agent_choice_outside_the_list_is_refused(self) -> None:
        wid = actions.define_workflow(origin=UI, key="p4", graph=plan("alpha"))["workflow_id"]
        self.allow(["alpha"])
        out = actions.assign_agent(origin=UI, workflow_id=wid, node_id="a", assignee="coder")
        self.assertFalse(out["ok"])
        self.assertIn("allowed agents", out["error"])

    def test_a_card_is_never_made_for_a_bot_outside_the_list_however_it_was_chosen(self) -> None:
        # Stored while every bot was allowed; the list comes afterwards.
        wid = actions.define_workflow(origin=UI, key="p5", graph=plan("coder"))["workflow_id"]
        self.allow(["alpha"])
        out = actions.create_tasks(wid, origin=UI, assignees={"a": "coder"})
        self.assertEqual(self.board.tool_args("kanban_create"), [])
        self.assertIn("allowed agents", str(out))
        # The same plan with the start dialog naming an allowed bot goes through.
        ok = actions.create_tasks(wid, origin=UI, assignees={"a": "alpha"})
        self.assertEqual([a["assignee"] for a in self.board.tool_args("kanban_create")], ["alpha"], ok.get("reason"))

    def test_the_validation_report_and_the_dry_run_say_so(self) -> None:
        wid = actions.define_workflow(origin=UI, key="p6", graph=plan("coder"))["workflow_id"]
        self.allow(["alpha"])
        report = views.validate_head(wid)
        self.assertIn("V14", [f["rule"] for f in report["errors"]])
        from _support import dryrun
        run = dryrun.simulate(wid)
        self.assertIn("V14", str(run))

    def test_the_planning_brief_names_the_allowed_bots(self) -> None:
        project = {"project_id": "pr_x", "name": "P", "goal": "Build it"}
        conn = db.connect()
        try:
            self.allow(["alpha", "runa"])
            brief = planning.build_brief(project, settings.effective(conn), run_id="run_1")
        finally:
            conn.close()
        self.assertIn("alpha, runa", brief)


if __name__ == "__main__":
    unittest.main()
