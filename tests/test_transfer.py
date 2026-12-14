"""Project export, import and duplicate: a file a person can keep, move and bring back — without it carrying
anything that would act on its own (bindings, autonomy) and without a half-written import."""

from __future__ import annotations

import json
import os
import shutil
import tempfile
import unittest

from _support import actions, db, store, transfer, views

UI = actions.Origin.ui(rpc="test", confirmed=True)
GRAPH = {"nodes": [{"id": "a", "type": "task", "title": "Write"},
                   {"id": "b", "type": "task", "title": "Review"},
                   {"id": "end", "type": "terminal", "title": "Done"}],
         "edges": [{"source": "a", "target": "b"}, {"source": "b", "target": "end"}]}


class Transfer(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-transfer-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        db.connect(create=True).close()
        made = actions.create_project(origin=UI, name="Release notes", goal="Write the notes for 0.5")
        self.project = made["effect"]["project_id"]
        first = actions.define_workflow(origin=UI, key="notes", title="Notes", graph=GRAPH, project_id=self.project)
        second_graph = json.loads(json.dumps(GRAPH))
        second_graph["nodes"][0]["title"] = "Write the draft"
        actions.define_workflow(origin=UI, key="notes", title="Notes", graph=second_graph)
        self.workflow = first["workflow_id"]
        # The source plan runs autonomously and is bound to a card: neither may travel in a file.
        db.with_write(lambda conn: store.set_policy(conn, self.workflow, mode="autonomous", actor="tester"))
        db.with_write(lambda conn: conn.execute(
            "INSERT INTO node_task_binding (workflow_id, node_id, kanban_task_id, board, op_id, bound_at)"
            " VALUES (?, 'a', 't_secret_card', 'default', 'seed', 'now')", (self.workflow,)))
        from _support import settings
        settings.write(origin=UI, key="planner_instructions", value="Prefer small steps", project_id=self.project)
        settings.write(origin=UI, key="default_autonomy", value="autonomous", project_id=self.project)

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def _projects(self) -> int:
        return len(views.projects(include_archived=True)["projects"])

    def test_the_export_holds_the_project_its_plans_and_every_revision_and_nothing_that_acts(self) -> None:
        doc = transfer.export_project(self.project)
        self.assertTrue(doc["ok"], doc)
        self.assertEqual((doc["format"], doc["format_version"]), (transfer.FORMAT, transfer.FORMAT_VERSION))
        self.assertEqual(doc["project"]["name"], "Release notes")
        self.assertEqual(doc["project"]["goal"], "Write the notes for 0.5")
        [plan] = doc["workflows"]
        self.assertEqual(plan["key"], "notes")
        self.assertEqual([r["revision"] for r in plan["revisions"]], [1, 2])
        self.assertEqual(plan["revisions"][1]["graph"]["nodes"][0]["title"], "Write the draft")
        text = json.dumps(doc)
        self.assertNotIn("t_secret_card", text)
        self.assertNotIn("autonomous", json.dumps(doc["workflows"]))
        self.assertEqual(doc["settings"], {"planner_instructions": "Prefer small steps"})
        self.assertTrue(any("Kanban" in line for line in doc["not_included"]))

    def test_an_import_brings_back_the_same_plans_under_new_ids_in_draft_and_manual(self) -> None:
        doc = transfer.export_project(self.project)
        out = transfer.import_project(origin=UI, document=json.loads(json.dumps(doc)))
        self.assertTrue(out["ok"], out.get("reason"))
        new_project = out["effect"]["project_id"]
        self.assertNotEqual(new_project, self.project)
        [new_wf] = out["effect"]["workflows"]
        self.assertNotEqual(new_wf["workflow_id"], self.workflow)
        self.assertNotEqual(new_wf["key"], "notes")
        conn = db.connect()
        try:
            source = [json.loads(r["graph"]) for r in conn.execute(
                "SELECT graph FROM workflow_revision WHERE workflow_id = ? ORDER BY revision", (self.workflow,))]
            copied = [json.loads(r["graph"]) for r in conn.execute(
                "SELECT graph FROM workflow_revision WHERE workflow_id = ? ORDER BY revision", (new_wf["workflow_id"],))]
            wf = store.get_workflow(conn, new_wf["workflow_id"])
            mode = store.get_policy(conn, new_wf["workflow_id"])["mode"]
            bindings = conn.execute("SELECT COUNT(*) FROM node_task_binding WHERE workflow_id = ?",
                                    (new_wf["workflow_id"],)).fetchone()[0]
            linked = conn.execute("SELECT COUNT(*) FROM project_workflow WHERE project_id = ?",
                                  (new_project,)).fetchone()[0]
            from _support import settings
            stored = settings._stored(conn, new_project)
        finally:
            conn.close()
        self.assertEqual(copied, source)
        self.assertEqual(wf["status"], "draft")
        self.assertEqual(mode, "manual")
        self.assertEqual(bindings, 0)
        self.assertEqual(linked, 1)
        self.assertEqual(stored, {"planner_instructions": "Prefer small steps"})

    def test_duplicate_is_an_import_of_the_export_under_a_new_name(self) -> None:
        out = transfer.duplicate_project(origin=UI, project_id=self.project, name="Release notes (Kopie)")
        self.assertTrue(out["ok"], out.get("reason"))
        names = sorted(p["name"] for p in views.projects()["projects"])
        self.assertEqual(names, ["Release notes", "Release notes (Kopie)"])

    def test_a_foreign_or_broken_file_writes_nothing(self) -> None:
        before = self._projects()
        for bad in ({}, {"format": "something-else", "format_version": 1},
                    {"format": transfer.FORMAT, "format_version": 99, "project": {"name": "x"}, "workflows": []}):
            out = transfer.import_project(origin=UI, document=bad)
            self.assertFalse(out["ok"], bad)
        doc = transfer.export_project(self.project)
        doc["workflows"][0]["revisions"][1]["graph"]["edges"].append({"source": "b", "target": "nowhere"})
        out = transfer.import_project(origin=UI, document=doc)
        self.assertFalse(out["ok"])
        self.assertIn("revision 2", out["reason"])
        self.assertEqual(self._projects(), before)

    def test_without_a_confirmation_nothing_is_imported(self) -> None:
        before = self._projects()
        out = transfer.import_project(origin=actions.Origin.ui(rpc="test", confirmed=False),
                                      document=transfer.export_project(self.project))
        self.assertFalse(out["ok"])
        self.assertEqual(self._projects(), before)


if __name__ == "__main__":
    unittest.main()
