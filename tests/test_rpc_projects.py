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


if __name__ == "__main__":
    unittest.main()
