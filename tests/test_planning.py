"""Describe it -> it gets built: the backend half of planning.

The flow the pane drives:

1. ``project_plan_start`` (a person's confirmed click) records a planning run and returns a deterministic
   brief built from the project's description, its effective settings and the tool contract;
2. the pane opens a Hermes agent session with ``session.create`` and sends the brief with ``prompt.submit``
   — both keyed by the run id, so a retried click reuses the session instead of opening a second one;
3. ``project_plan_record`` stores which session got the brief (or why sending failed);
4. the agent calls ``orchestrator_define_workflow`` with the project id, which files the plan under the
   project and gives a *new* workflow the project's configured starting autonomy.

What these tests pin is the part that must not drift: the brief is data built by code, not free text; a
plan lands in the project it was made for; a new plan inherits the person's autonomy choice while an
existing one is never silently re-moded; and a planning run is a recorded fact, not a hope.
"""

import json
import os
import shutil
import tempfile
import unittest

from _support import db, events, planning, rpc, settings, store, tools, version, views

GRAPH = {
    "nodes": [{"id": "n1", "type": "task", "title": "Write the notes"},
              {"id": "end", "type": "terminal", "title": "Done"}],
    "edges": [{"source": "n1", "target": "end"}],
}


class PlanningCase(unittest.TestCase):
    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-planning-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.conn = db.connect(create=True)
        self.project_id = db.with_write(lambda conn: store.create_project(
            conn, name="Release notes", goal="Write release notes for 0.5 from the changelog"))["project_id"]

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    def define_by_agent(self, key: str = "notes", **extra) -> dict:
        return json.loads(tools.define_workflow_handler({"key": key, "title": "Notes", "graph": GRAPH,
                                                         **extra}))

    def mode_of(self, workflow_id: str) -> str:
        return store.get_policy(self.conn, workflow_id)["mode"]


class DefineIntoAProject(PlanningCase):
    def test_an_agent_plan_lands_in_its_project_with_the_configured_autonomy(self):
        rpc.settings_set_handler({"key": "default_autonomy", "value": "assisted", "confirmed": True})
        out = self.define_by_agent(project_id=self.project_id)
        self.assertTrue(out["ok"], out["reason"])
        wid = out["workflow_id"]
        self.assertEqual(store.projects_for_workflow(self.conn, wid), [self.project_id])
        self.assertEqual(self.mode_of(wid), "assisted")
        types = [e["type"] for e in events.read_after(self.conn, after=0, limit=100)["events"]]
        self.assertIn("project.workflow_linked", types)
        self.assertIn("policy.applied_from_settings", types)

    def test_a_project_override_beats_the_global_default(self):
        rpc.settings_set_handler({"key": "default_autonomy", "value": "assisted", "confirmed": True})
        rpc.settings_set_handler({"key": "default_autonomy", "value": "autonomous",
                                  "project_id": self.project_id, "confirmed": True})
        out = self.define_by_agent(project_id=self.project_id)
        self.assertEqual(self.mode_of(out["workflow_id"]), "autonomous")

    def test_a_new_revision_never_re_modes_an_existing_workflow(self):
        first = self.define_by_agent(project_id=self.project_id)
        wid = first["workflow_id"]
        self.assertEqual(self.mode_of(wid), "manual")
        rpc.settings_set_handler({"key": "default_autonomy", "value": "autonomous", "confirmed": True})
        graph = {**GRAPH, "nodes": [*GRAPH["nodes"][:1],
                                    {"id": "n2", "type": "task", "title": "Review"}, GRAPH["nodes"][1]],
                 "edges": [{"source": "n1", "target": "n2"}, {"source": "n2", "target": "end"}]}
        second = json.loads(tools.define_workflow_handler({"key": "notes", "graph": graph,
                                                           "project_id": self.project_id}))
        self.assertTrue(second["ok"], second["reason"])
        self.assertEqual(self.mode_of(wid), "manual",
                         "a settings change must not silently widen autonomy on a plan that already exists")

    def test_an_unknown_project_refuses_and_stores_nothing(self):
        out = self.define_by_agent(project_id="pr-nope")
        self.assertFalse(out["ok"])
        self.assertIsNone(self.conn.execute("SELECT id FROM workflow WHERE key = 'notes'").fetchone())

    def test_without_a_project_nothing_changes(self):
        out = self.define_by_agent()
        self.assertTrue(out["ok"], out["reason"])
        self.assertEqual(store.projects_for_workflow(self.conn, out["workflow_id"]), [])
        self.assertEqual(self.mode_of(out["workflow_id"]), "manual")

    def test_the_tool_schema_offers_project_id(self):
        schema = next(s for name, s, _h in tools.TOOLS if name == version.TOOL_DEFINE_WORKFLOW)
        self.assertIn("project_id", schema["parameters"]["properties"])


class Brief(PlanningCase):
    def brief(self) -> str:
        project = store.get_project(self.conn, self.project_id)
        return planning.build_brief(project, settings.effective(self.conn, self.project_id), run_id="run-1")

    def test_the_brief_carries_what_the_planner_needs_and_nothing_invented(self):
        text = self.brief()
        for needed in (self.project_id, "Release notes", "Write release notes for 0.5 from the changelog",
                       "orchestrator_define_workflow", "project_id", "manual", "run-1"):
            self.assertIn(needed, text)

    def test_the_brief_is_deterministic(self):
        self.assertEqual(self.brief(), self.brief())
        self.assertEqual(planning.brief_hash(self.brief()), planning.brief_hash(self.brief()))

    def test_planner_instructions_are_included_as_data(self):
        rpc.settings_set_handler({"key": "planner_instructions", "value": "Prefer two reviewers.",
                                  "confirmed": True})
        self.assertIn("Prefer two reviewers.", self.brief())

    def test_the_brief_follows_the_autonomy_mode_for_problems(self):
        self.assertIn("Needs Attention", self.brief())  # manual: ask, do not repair on your own
        rpc.settings_set_handler({"key": "default_autonomy", "value": "autonomous", "confirmed": True})
        self.assertIn("retry budget", self.brief())


class PlanningRuns(PlanningCase):
    def start(self, **extra) -> dict:
        return rpc.project_plan_start_handler({"project_id": self.project_id, "confirmed": True, **extra})

    def test_start_refuses_without_literal_true(self):
        out = rpc.project_plan_start_handler({"project_id": self.project_id})
        self.assertFalse(out["ok"])
        self.assertIn("confirmed", out["error"])

    def test_start_refuses_a_project_without_a_description(self):
        empty = db.with_write(lambda conn: store.create_project(conn, name="Empty"))["project_id"]
        out = rpc.project_plan_start_handler({"project_id": empty, "confirmed": True})
        self.assertFalse(out["ok"])
        self.assertIn("description", out["reason"])

    def test_start_records_a_run_and_returns_the_brief(self):
        out = self.start()
        self.assertTrue(out["ok"], out)
        effect = out["effect"]
        self.assertTrue(effect["run_id"])
        self.assertIn(self.project_id, effect["brief"])
        row = self.conn.execute("SELECT state, brief_hash FROM project_run WHERE run_id = ?",
                                (effect["run_id"],)).fetchone()
        self.assertEqual(row["state"], "requested")
        self.assertEqual(row["brief_hash"], planning.brief_hash(effect["brief"]))

    def test_record_marks_the_session_that_received_the_brief(self):
        run_id = self.start()["effect"]["run_id"]
        out = rpc.project_plan_record_handler({"run_id": run_id, "state": "submitted",
                                               "session_id": "sess-42", "confirmed": True})
        self.assertTrue(out["ok"], out)
        row = self.conn.execute("SELECT state, session_id FROM project_run WHERE run_id = ?",
                                (run_id,)).fetchone()
        self.assertEqual((row["state"], row["session_id"]), ("submitted", "sess-42"))

    def test_record_keeps_the_failure_reason(self):
        run_id = self.start()["effect"]["run_id"]
        out = rpc.project_plan_record_handler({"run_id": run_id, "state": "failed",
                                               "detail": "Hermes gateway unavailable", "confirmed": True})
        self.assertTrue(out["ok"], out)
        row = self.conn.execute("SELECT state, detail FROM project_run WHERE run_id = ?",
                                (run_id,)).fetchone()
        self.assertEqual((row["state"], row["detail"]), ("failed", "Hermes gateway unavailable"))

    def test_record_refuses_an_unknown_run_and_an_invented_state(self):
        self.assertFalse(rpc.project_plan_record_handler({"run_id": "run-nope", "state": "submitted",
                                                          "session_id": "s", "confirmed": True})["ok"])
        run_id = self.start()["effect"]["run_id"]
        self.assertFalse(rpc.project_plan_record_handler({"run_id": run_id, "state": "done",
                                                          "confirmed": True})["ok"])

    def test_submitted_needs_the_session_it_was_submitted_to(self):
        run_id = self.start()["effect"]["run_id"]
        out = rpc.project_plan_record_handler({"run_id": run_id, "state": "submitted", "confirmed": True})
        self.assertFalse(out["ok"])

    def test_the_project_list_shows_the_latest_run(self):
        run_id = self.start()["effect"]["run_id"]
        rpc.project_plan_record_handler({"run_id": run_id, "state": "submitted", "session_id": "sess-42",
                                         "confirmed": True})
        row = next(p for p in views.projects()["projects"] if p["project_id"] == self.project_id)
        self.assertEqual(row["latest_run"]["run_id"], run_id)
        self.assertEqual(row["latest_run"]["session_id"], "sess-42")
        self.assertEqual(row["latest_run"]["state"], "submitted")


class DeletingAProjectTakesItsOwnRows(PlanningCase):
    """Deleting a project removes OUR rows for it — all of them, including the two tables 0.5 added.

    A setting override scoped to a deleted project would be unreadable (no project to show it under) and
    would come back to life if an id were ever reused; a planning run would point at nothing. Neither is
    the person's data outside this plugin, so both go with the project — and the plans still survive.
    """

    def test_delete_removes_overrides_and_runs_but_keeps_plans_and_global_settings(self):
        rpc.settings_set_handler({"key": "default_autonomy", "value": "assisted", "confirmed": True})
        rpc.settings_set_handler({"key": "default_autonomy", "value": "autonomous",
                                  "project_id": self.project_id, "confirmed": True})
        run_id = rpc.project_plan_start_handler({"project_id": self.project_id, "confirmed": True})["effect"]["run_id"]
        plan = self.define_by_agent(project_id=self.project_id)

        out = rpc.project_delete_handler({"project_id": self.project_id, "intent": "delete", "confirmed": True})

        self.assertTrue(out["ok"], out)
        self.assertEqual(out["effect"]["kept_workflows"], [plan["workflow_id"]])
        self.assertEqual(out["effect"]["removed_settings"], 1)
        self.assertEqual(out["effect"]["removed_runs"], 1)
        self.assertIsNone(self.conn.execute("SELECT 1 FROM setting WHERE scope = ?", (self.project_id,)).fetchone())
        self.assertIsNone(self.conn.execute("SELECT 1 FROM project_run WHERE run_id = ?", (run_id,)).fetchone())
        self.assertEqual(settings.value(self.conn, "default_autonomy"), "assisted",
                         "the global value is not the project's to delete")
        self.assertIsNotNone(store.get_workflow(self.conn, plan["workflow_id"]))



class ProjectProgress(PlanningCase):
    """What the project card shows: how far its plans got, computed from our own rows, never guessed.

    Planned work is the task-type nodes of each linked plan's head revision. A node is counted by its last
    observed state; a node nobody observed yet is "not started", not done. A project without a plan says
    so (planned 0, percent None) instead of showing an empty bar that reads like 0 % of something.
    """

    def project(self, conn_rows=None) -> dict:
        return next(p for p in views.projects()["projects"] if p["project_id"] == self.project_id)

    def observe(self, workflow_id: str, node_id: str, state: str) -> None:
        db.with_write(lambda conn: conn.execute(
            "INSERT OR REPLACE INTO projection (workflow_id, node_id, kanban_task_id, kanban_status,"
            " lease_state, derived_state, basis, seen_at) VALUES (?, ?, ?, 'x', 'held', ?, 'read',"
            " '2026-12-14T00:00:00+00:00')", (workflow_id, node_id, f"t-{node_id}", state)))

    def test_a_project_without_a_plan_says_so(self):
        progress = self.project()["progress"]
        self.assertEqual(progress["planned"], 0)
        self.assertIsNone(progress["percent"])
        self.assertEqual(progress["workflows"], [])

    def test_counts_come_from_task_nodes_and_observed_states(self):
        graph = {"nodes": [{"id": "a", "type": "task", "title": "A"}, {"id": "b", "type": "task", "title": "B"},
                           {"id": "c", "type": "review", "title": "C"}, {"id": "end", "type": "terminal", "title": "End"}],
                 "edges": [{"source": "a", "target": "b"}, {"source": "b", "target": "c"},
                           {"source": "c", "target": "end"}]}
        wid = json.loads(tools.define_workflow_handler({"key": "p", "graph": graph,
                                                        "project_id": self.project_id}))["workflow_id"]
        self.observe(wid, "a", "done")
        self.observe(wid, "b", "running")
        progress = self.project()["progress"]
        self.assertEqual(progress["planned"], 3, "the terminal node is not work")
        self.assertEqual(progress["done"], 1)
        self.assertEqual(progress["active"], 1)
        self.assertEqual(progress["not_started"], 1, "never observed is not started, not done")
        self.assertEqual(progress["percent"], 33)
        self.assertEqual([w["workflow_id"] for w in progress["workflows"]], [wid])

    def test_blocked_and_failed_are_counted_as_needing_attention(self):
        wid = self.define_by_agent(project_id=self.project_id)["workflow_id"]
        self.observe(wid, "n1", "failed")
        progress = self.project()["progress"]
        self.assertEqual(progress["stuck"], 1)
        self.assertEqual(progress["done"], 0)

if __name__ == "__main__":
    unittest.main()
