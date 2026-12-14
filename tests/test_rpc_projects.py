"""The project doors: create, rename, archive, restore, delete — and what delete must not touch.

`store` can do all of this since migration 5, and nothing can reach it: the same shape as finding A13,
one table over. These tests come first because each door has a refusal that matters more than its happy
path — a create without a ticked acknowledgement, a rename of something that is not there, and above all
a delete that reaches outside our own rows.

They go through the RPC handlers, not the store, on purpose: the store is already covered by
`test_projects.py`, and what is unproven here is exactly the part a person or an agent can call.
"""

import os
import shutil
import tempfile
import unittest

from _support import db, events, rpc, store


class ProjectDoors(unittest.TestCase):
    """One private database per test: `_support` shares one directory per process otherwise."""

    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-project-doors-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.conn = db.connect(create=True)

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    def create(self, name: str = "Release notes", **extra) -> dict:
        params = {"name": name, "confirmed": True, **extra}
        out = rpc.project_create_handler(params)
        self.assertTrue(out.get("ok"), out)
        return out

    def test_create_refuses_without_literal_true(self):
        out = rpc.project_create_handler({"name": "No tick"})
        self.assertFalse(out["ok"])
        self.assertIn("confirmed", out["error"])
        self.assertEqual(store.list_projects(self.conn), [])

    def test_create_refuses_a_blank_name(self):
        out = rpc.project_create_handler({"name": "   ", "confirmed": True})
        self.assertFalse(out["ok"])
        self.assertEqual(store.list_projects(self.conn), [])

    def test_create_stores_the_project_and_writes_an_event(self):
        out = self.create("Release notes", goal="Ship 0.4.0")
        project_id = out["effect"]["project_id"]
        stored = store.get_project(self.conn, project_id)
        self.assertIsNotNone(stored)
        self.assertEqual(stored["goal"], "Ship 0.4.0")
        page = events.read_after(self.conn, after=0, limit=50)
        self.assertIn("project.created", [row["type"] for row in page["events"]])

    def test_rename_needs_a_target_that_exists(self):
        project_id = self.create()["effect"]["project_id"]
        out = rpc.project_rename_handler({"project_id": project_id, "name": "Renamed", "confirmed": True})
        self.assertTrue(out["ok"], out)
        self.assertEqual(store.get_project(self.conn, project_id)["name"], "Renamed")
        missing = rpc.project_rename_handler({"project_id": "pr-nope", "name": "X", "confirmed": True})
        self.assertFalse(missing["ok"])

    def test_archive_hides_and_restore_brings_back(self):
        project_id = self.create()["effect"]["project_id"]
        archived = rpc.project_archive_handler(
            {"project_id": project_id, "reason": "shipped", "confirmed": True})
        self.assertTrue(archived["ok"], archived)
        self.assertEqual(store.list_projects(self.conn), [])
        restored = rpc.project_restore_handler({"project_id": project_id, "confirmed": True})
        self.assertTrue(restored["ok"], restored)
        self.assertEqual(len(store.list_projects(self.conn)), 1)

    def test_delete_needs_the_word_delete_and_keeps_the_workflow(self):
        project_id = self.create()["effect"]["project_id"]
        workflow_id = db.with_write(
            lambda conn: store.ensure_workflow(conn, key="wf-keep", title="Keep me")["id"])
        db.with_write(lambda conn: store.link_workflow(conn, project_id, workflow_id))

        # A tick alone is not enough for the one verb that removes rows.
        refused = rpc.project_delete_handler({"project_id": project_id, "confirmed": True})
        self.assertFalse(refused["ok"])
        self.assertIn("intent", refused["error"])
        self.assertIsNotNone(store.get_project(self.conn, project_id))

        deleted = rpc.project_delete_handler(
            {"project_id": project_id, "intent": "delete", "confirmed": True})
        self.assertTrue(deleted["ok"], deleted)
        self.assertIsNone(store.get_project(self.conn, project_id))
        # The plan survives, unlinked, and the answer says so.
        self.assertIsNotNone(store.get_workflow(self.conn, workflow_id))
        self.assertEqual(deleted["effect"]["kept_workflows"], [workflow_id])

    def test_delete_of_an_unknown_project_refuses_instead_of_pretending(self):
        out = rpc.project_delete_handler(
            {"project_id": "pr-nope", "intent": "delete", "confirmed": True})
        self.assertFalse(out["ok"])


class ProjectHinge(unittest.TestCase):
    """Attaching a plan to a project — the hinge that makes "create a project and run a workflow" real.

    `store.link_workflow` existed and was only ever called from test setup, which is finding A1's shape
    once more: a project you cannot put anything into is a drawer with no shelf.
    """

    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-project-hinge-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.conn = db.connect(create=True)

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    def seed(self) -> tuple[str, str]:
        project_id = db.with_write(lambda conn: store.create_project(conn, name="P"))["project_id"]
        workflow_id = db.with_write(
            lambda conn: store.ensure_workflow(conn, key="wf-hinge", title="Plan")["id"])
        return project_id, workflow_id

    def test_link_refuses_without_literal_true(self):
        project_id, workflow_id = self.seed()
        out = rpc.project_link_handler({"project_id": project_id, "workflow_id": workflow_id})
        self.assertFalse(out["ok"])
        self.assertIn("confirmed", out["error"])
        self.assertEqual(store.projects_for_workflow(self.conn, workflow_id), [])

    def test_link_attaches_the_workflow_and_writes_an_event(self):
        project_id, workflow_id = self.seed()
        out = rpc.project_link_handler({"project_id": project_id, "workflow_id": workflow_id,
                                        "confirmed": True})
        self.assertTrue(out["ok"], out)
        self.assertEqual(store.projects_for_workflow(self.conn, workflow_id), [project_id])
        page = events.read_after(self.conn, after=0, limit=50)
        self.assertIn("project.workflow_linked", [row["type"] for row in page["events"]])

    def test_link_refuses_a_project_or_workflow_that_does_not_exist(self):
        project_id, workflow_id = self.seed()
        missing_project = rpc.project_link_handler(
            {"project_id": "pr-nope", "workflow_id": workflow_id, "confirmed": True})
        self.assertFalse(missing_project["ok"])
        missing_workflow = rpc.project_link_handler(
            {"project_id": project_id, "workflow_id": "wf-nope", "confirmed": True})
        self.assertFalse(missing_workflow["ok"])

    def test_unlink_removes_the_link_and_refuses_when_there_is_none(self):
        project_id, workflow_id = self.seed()
        rpc.project_link_handler({"project_id": project_id, "workflow_id": workflow_id,
                                  "confirmed": True})
        out = rpc.project_unlink_handler({"project_id": project_id, "workflow_id": workflow_id,
                                          "confirmed": True})
        self.assertTrue(out["ok"], out)
        self.assertEqual(store.projects_for_workflow(self.conn, workflow_id), [])
        again = rpc.project_unlink_handler({"project_id": project_id, "workflow_id": workflow_id,
                                           "confirmed": True})
        self.assertFalse(again["ok"])


class WorkflowCompletion(unittest.TestCase):
    """"Finish this" needs a door, and it must not pretend the board is finished.

    The status is ours (I2): Kanban stays the truth about the work. So completion names the bound cards
    the last board read still shows as unfinished, as gaps the person can act on — instead of quietly
    writing `completed` and letting the pane imply the work is done.
    """

    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-complete-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.conn = db.connect(create=True)
        self.workflow_id = db.with_write(
            lambda conn: store.ensure_workflow(conn, key="wf-done", title="Finish me")["id"])

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    def _bind_a_card(self, *, task_id: str = "t1") -> None:
        """A card we created: bound to a node. Completion must not lose this fact.

        The binding is the authoritative "a card exists for this node"; a projection row is only what we
        last *read* about it. A test that only writes a projection row describes a state the product
        cannot actually be in.
        """
        def run(conn):
            conn.execute(
                "INSERT OR REPLACE INTO node_task_binding (workflow_id, node_id, kanban_task_id,"
                " board, op_id, bound_at) VALUES (?, 'n1', ?, 'default', 'op-1',"
                " '2026-12-14T00:00:00+00:00')", (self.workflow_id, task_id))
        db.with_write(run)

    def _project_a_card(self, derived_state: str, kanban_status: str, *, task_id: str = "t1") -> None:
        """Binding plus a board read — the normal case for a card we have looked at."""
        self._bind_a_card(task_id=task_id)

        def run(conn):
            conn.execute(
                "INSERT OR REPLACE INTO projection (workflow_id, node_id, kanban_task_id,"
                " kanban_status, lease_state, derived_state, basis, seen_at)"
                " VALUES (?, 'n1', ?, ?, 'held', ?, 'read', '2026-12-14T00:00:00+00:00')",
                (self.workflow_id, task_id, kanban_status, derived_state))
        db.with_write(run)

    def test_complete_refuses_without_literal_true(self):
        out = rpc.complete_workflow_handler({"workflow_id": self.workflow_id})
        self.assertFalse(out["ok"])
        self.assertIn("confirmed", out["error"])
        self.assertEqual(store.get_workflow(self.conn, self.workflow_id)["status"], "draft")

    def test_complete_sets_the_status_and_names_cards_that_still_look_unfinished(self):
        self._project_a_card("running", "in_progress")
        out = rpc.complete_workflow_handler({"workflow_id": self.workflow_id, "confirmed": True})
        self.assertTrue(out["ok"], out)
        self.assertEqual(store.get_workflow(self.conn, self.workflow_id)["status"], "completed")
        self.assertEqual([c["node_id"] for c in out["effect"]["open_cards"]], ["n1"])
        self.assertTrue(any("n1" in g for g in out["gaps"]), out["gaps"])

    def test_complete_with_every_card_done_reports_no_open_cards(self):
        self._project_a_card("done", "done")
        out = rpc.complete_workflow_handler({"workflow_id": self.workflow_id, "confirmed": True})
        self.assertTrue(out["ok"], out)
        self.assertEqual(out["effect"]["open_cards"], [])
        self.assertEqual(out["effect"]["never_read"], [])
        self.assertEqual(out["effect"]["bound_cards"], 1)
        self.assertEqual(out["effect"]["cards_read"], 1)
        self.assertEqual(out["gaps"], [])

    def test_a_bound_card_that_was_never_read_is_reported_as_unknown(self):
        """The honesty rule: "we never looked" is not "nothing is outstanding".

        A workflow whose cards were bound but never read through `/status` would otherwise complete with
        an empty gap list, which reads exactly like a finished plan.
        """
        self._bind_a_card()  # bound, and deliberately never projected
        out = rpc.complete_workflow_handler({"workflow_id": self.workflow_id, "confirmed": True})
        self.assertTrue(out["ok"], out)
        effect = out["effect"]
        self.assertEqual(effect["bound_cards"], 1)
        self.assertEqual(effect["cards_read"], 0)
        self.assertEqual([card["node_id"] for card in effect["never_read"]], ["n1"])
        self.assertTrue(any("never read" in gap for gap in out["gaps"]), out["gaps"])

    def test_complete_refuses_an_unknown_workflow(self):
        out = rpc.complete_workflow_handler({"workflow_id": "wf-nope", "confirmed": True})
        self.assertFalse(out["ok"])


if __name__ == "__main__":
    unittest.main()
