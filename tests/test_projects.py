"""A project is the unit a person actually manages; a workflow is one plan inside it.

Why this file exists before the feature does: `REQUIREMENTS.md` 38.2 is the largest un-met P1 row, and
the reason it stayed un-met is that nothing in the schema could hold a project. These tests come first
so the shape is decided by what a reader needs to know — which workflows belong to a project, what
deleting one does, and what it must never touch.

The rule this file exists to pin: **deleting a project removes our rows and nothing else.** No Kanban
task, no workflow revision, no repository, no agent profile. A delete that reaches outside our own
database is unrecoverable for the person who pressed it, and "we asked first" is not a fix.
"""

import os
import shutil
import tempfile
import unittest
from unittest import mock

from _support import actions, db, kanban_view, migrations, store, views


class ProjectSchema(unittest.TestCase):
    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-projects-")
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

    def _tables(self) -> set[str]:
        rows = self.conn.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()
        return {str(r["name"]) for r in rows}

    def test_migration_5_creates_the_project_tables(self):
        # >= rather than ==: later migrations are expected, and pinning the latest number here would make
        # every future schema step look like a regression of this one.
        self.assertGreaterEqual(migrations.LATEST_VERSION, 5)
        tables = self._tables()
        self.assertIn("project", tables)
        self.assertIn("project_workflow", tables)

    def test_a_project_round_trips_through_the_store(self):
        project = store.create_project(self.conn, name="Release notes", goal="Ship the plugin")
        self.conn.commit()
        read = store.get_project(self.conn, project["project_id"])
        self.assertIsNotNone(read)
        self.assertEqual(read["name"], "Release notes")
        self.assertEqual(read["goal"], "Ship the plugin")
        self.assertEqual(read["status"], "active")

    def test_two_projects_do_not_see_each_other(self):
        a = store.create_project(self.conn, name="A")
        b = store.create_project(self.conn, name="B")
        self.conn.commit()
        only_a = store.list_projects(self.conn)
        self.assertEqual({p["project_id"] for p in only_a}, {a["project_id"], b["project_id"]})
        # Linking a workflow to A must not make it visible from B.
        workflow_id = store.ensure_workflow(self.conn, key="wf-a", title="Plan A")["id"]
        self.conn.commit()
        store.link_workflow(self.conn, a["project_id"], workflow_id)
        self.conn.commit()
        self.assertEqual([w for w in store.projects_for_workflow(self.conn, workflow_id)],
                         [a["project_id"]])

    def test_archiving_hides_a_project_without_deleting_it(self):
        project = store.create_project(self.conn, name="Old")
        self.conn.commit()
        store.archive_project(self.conn, project["project_id"], reason="done with it")
        self.conn.commit()
        self.assertEqual(store.list_projects(self.conn), [])
        self.assertEqual(len(store.list_projects(self.conn, include_archived=True)), 1)
        store.restore_project(self.conn, project["project_id"])
        self.conn.commit()
        self.assertEqual(len(store.list_projects(self.conn)), 1)

    def test_deleting_a_project_keeps_the_workflow_and_its_bindings(self):
        project = store.create_project(self.conn, name="Delete me")
        workflow_id = store.ensure_workflow(self.conn, key="wf-keep", title="Keep me")["id"]
        self.conn.commit()
        store.link_workflow(self.conn, project["project_id"], workflow_id)
        self.conn.commit()

        result = store.delete_project(self.conn, project["project_id"])
        self.conn.commit()

        self.assertIsNone(store.get_project(self.conn, project["project_id"]))
        # The plan survives: deleting a project unlinks it, it does not destroy work.
        self.assertIsNotNone(store.get_workflow(self.conn, workflow_id))
        self.assertEqual(result["kept_workflows"], [workflow_id])
        self.assertEqual(store.projects_for_workflow(self.conn, workflow_id), [])

    def test_deleting_an_unknown_project_refuses_instead_of_succeeding_quietly(self):
        with self.assertRaises(KeyError):
            store.delete_project(self.conn, "pr-does-not-exist")


class ProjectView(unittest.TestCase):
    """The read the pane's sidebar needs: which projects exist, and how many plans each holds."""

    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-project-view-")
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

    def test_counts_the_workflows_a_project_holds(self):
        a = db.with_write(lambda conn: store.create_project(conn, name="A"))
        b = db.with_write(lambda conn: store.create_project(conn, name="B"))
        workflow_id = db.with_write(
            lambda conn: store.ensure_workflow(conn, key="wf-a", title="Plan A")["id"])
        db.with_write(lambda conn: store.link_workflow(conn, a["project_id"], workflow_id))

        body = views.projects()
        self.assertTrue(body["ok"], body)
        by_id = {row["project_id"]: row for row in body["projects"]}
        self.assertEqual(by_id[a["project_id"]]["workflow_count"], 1)
        self.assertEqual(by_id[b["project_id"]]["workflow_count"], 0)
        self.assertEqual(body["honesty"]["confidence"], "observed")

    def test_the_board_is_read_once_however_many_projects_there_are(self):
        # Measured by tools/perf_check.py: /projects listed the board once PER project (40 projects, 40
        # reads, the slowest read in the pane). One listing serves every project of one read.
        ui = actions.Origin.ui(rpc="test", confirmed=True)
        graph = {"nodes": [{"id": "n1", "type": "task", "title": "Do"},
                           {"id": "end", "type": "terminal", "title": "Done"}],
                 "edges": [{"source": "n1", "target": "end"}]}
        for i in range(5):
            project = db.with_write(lambda conn, i=i: store.create_project(conn, name=f"P{i}"))
            out = actions.define_workflow(origin=ui, key=f"wf-{i}", graph=graph, project_id=project["project_id"])
            self.assertTrue(out["ok"], out.get("reason"))
            # Started: its task node is bound to a card on the default board, as create_tasks leaves it.
            db.with_write(lambda conn, wid=out["workflow_id"], i=i: conn.execute(
                "INSERT INTO node_task_binding (workflow_id, node_id, kanban_task_id, board, op_id, bound_at)"
                " VALUES (?, 'n1', ?, NULL, 'seed', 'now')", (wid, f"t_{i}")))
        with mock.patch.object(kanban_view, "task_list",
                               return_value={"tasks": [], "total": 0, "gaps": []}) as listing:
            body = views.projects()
        self.assertTrue(body["ok"], body)
        self.assertEqual(len(body["projects"]), 5)
        self.assertEqual(listing.call_count, 1)

    def test_hides_archived_projects_unless_they_are_asked_for(self):
        project = db.with_write(lambda conn: store.create_project(conn, name="Old"))
        db.with_write(lambda conn: store.archive_project(conn, project["project_id"]))
        self.assertEqual(views.projects()["projects"], [])
        self.assertEqual(len(views.projects(include_archived=True)["projects"]), 1)


if __name__ == "__main__":
    unittest.main()
