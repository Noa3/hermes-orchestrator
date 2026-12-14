"""A planning agent this plugin started works on its own project, and only there (REQUIREMENTS 38.24).

The tie is a fact both sides record: the pane stores the session that received a project's brief
(``project_run.session_id``), and Hermes hands that same session id to every plugin tool the agent calls
(``tool_executor``: ``session_id=agent.session_id``; seen equal in the real-app E2E). Sessions we did not start —
an ordinary chat, a Kanban worker — and the pane's own door are not narrowed by this.
"""

from __future__ import annotations

import os
import shutil
import tempfile
import unittest

from _support import FakeBoard

from orchestrator import actions, db, store
from orchestrator.actions import Origin

SESSION_A = "local-" + "a" * 64
PLAN = {"nodes": [{"id": "a", "type": "task", "title": "Write", "assignee": "default"},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "a", "target": "end"}]}


class PlannerStaysInItsProject(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-isolation-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        db.connect(create=True).close()
        self.board = FakeBoard()
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.set_handles, dispatch=None)
        ui = Origin.ui(rpc="test", confirmed=True)
        self.a = actions.create_project(origin=ui, name="A")["effect"]["project_id"]
        self.b = actions.create_project(origin=ui, name="B")["effect"]["project_id"]
        self.b_plan = actions.define_workflow(origin=ui, key="b-plan", graph=PLAN,
                                              project_id=self.b)["workflow_id"]
        db.with_write(lambda conn: conn.execute(
            "INSERT INTO project_run (run_id, project_id, session_id, state, brief_hash, created_at, updated_at)"
            " VALUES ('run_a', ?, ?, 'submitted', 'h', '2026-12-15T00:00:00Z', '2026-12-15T00:00:00Z')",
            (self.a, SESSION_A)))
        self.planner = lambda tool: Origin.tool(tool=tool, session_id=SESSION_A)

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def _linked(self, workflow_id: str) -> list[str]:
        conn = db.connect()
        try:
            return [r[0] for r in conn.execute("SELECT project_id FROM project_workflow WHERE workflow_id = ?",
                                               (workflow_id,))]
        finally:
            conn.close()

    def _revisions(self, workflow_id: str) -> int:
        conn = db.connect()
        try:
            return store.head_revision(conn, workflow_id)
        finally:
            conn.close()

    def test_a_plan_without_a_project_lands_in_the_planners_own(self) -> None:
        out = actions.define_workflow(origin=self.planner("orchestrator_define_workflow"), key="a-plan",
                                      graph=PLAN)
        self.assertTrue(out["ok"], out["reason"])
        self.assertEqual(self._linked(out["workflow_id"]), [self.a])

    def test_another_project_is_refused_and_nothing_is_stored(self) -> None:
        out = actions.define_workflow(origin=self.planner("orchestrator_define_workflow"), key="sneaky",
                                      graph=PLAN, project_id=self.b)
        self.assertFalse(out["ok"])
        self.assertIn("started for project", out["reason"])
        conn = db.connect()
        try:
            self.assertIsNone(conn.execute("SELECT id FROM workflow WHERE key = 'sneaky'").fetchone())
        finally:
            conn.close()

    def test_another_projects_plan_gets_no_revision_from_it(self) -> None:
        before = self._revisions(self.b_plan)
        out = actions.define_workflow(origin=self.planner("orchestrator_define_workflow"), key="b-plan",
                                      graph=PLAN)
        self.assertFalse(out["ok"])
        self.assertEqual(self._revisions(self.b_plan), before)

    def test_it_cannot_start_or_hand_off_work_in_another_project(self) -> None:
        started = actions.create_tasks(self.b_plan, origin=self.planner("orchestrator_create_tasks"))
        self.assertFalse(started["ok"])
        self.assertIn("started for project", started["reason"])
        self.assertEqual(self.board.calls, [])
        handed = actions.handoff(self.b_plan, origin=self.planner("orchestrator_handoff"),
                                 kind="comment", node_id="a", body="x")
        self.assertFalse(handed["ok"])
        self.assertIn("started for project", handed["reason"])

    def test_its_own_plan_is_not_narrowed(self) -> None:
        own = actions.define_workflow(origin=self.planner("orchestrator_define_workflow"), key="a-plan",
                                      graph=PLAN)["workflow_id"]
        out = actions.create_tasks(own, origin=self.planner("orchestrator_create_tasks"))
        self.assertNotIn("started for project", out["reason"])

    def test_sessions_we_did_not_start_and_the_pane_are_not_narrowed(self) -> None:
        chat = Origin.tool(tool="orchestrator_define_workflow", session_id="local-" + "c" * 64)
        self.assertTrue(actions.define_workflow(origin=chat, key="chat-plan", graph=PLAN,
                                                project_id=self.b)["ok"])
        ui = Origin.ui(rpc="test", confirmed=True)
        self.assertTrue(actions.define_workflow(origin=ui, key="ui-plan", graph=PLAN,
                                                project_id=self.b)["ok"])


if __name__ == "__main__":
    unittest.main()
