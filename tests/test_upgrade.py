"""A person who used an older release updates, and keeps everything — without duplicate work (REQUIREMENTS 38.28,
38.32: "update/migration-on-upgrade").

Each fixture in `tests/fixtures/upgrade/` was written by that release's REAL code (`tools/make_upgrade_fixture.py`
runs the old `backend/` from git): a plan with two revisions, its first task started (one card), the plan paused,
and from 0.4.0 on a project holding it. Here the current code opens that database the way the plugin does after
an update, migrates it, and must then show the same plan, card and pause; resume it; refuse to create the card it
already made; take a third revision; and accept the new settings and projects.
"""

from __future__ import annotations

import json
import os
import shutil
import sqlite3
import tempfile
import unittest
from pathlib import Path

from _support import FakeBoard, actions, db, migrations, paths, settings, store, views

FIXTURES = Path(__file__).resolve().parent / "fixtures" / "upgrade"
LATEST = max(version for version, _name, _step in migrations.MIGRATIONS)


def _load(sql_file: Path) -> None:
    target = paths.db_path()
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(target)
    try:
        conn.executescript(sql_file.read_text(encoding="utf-8-sig"))
    finally:
        conn.close()


class UpgradeFrom:
    """The checks every release's fixture must pass (mixed into one TestCase per fixture)."""

    fixture: str = ""

    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-upgrade-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        _load(FIXTURES / self.fixture)
        self.board = FakeBoard(assignees=("default",),
                               tasks=[{"id": "t_old1", "title": "Draft the notes", "assignee": "default",
                                       "status": "running", "session_id": None}])
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.set_handles, dispatch=None)
        conn = sqlite3.connect(paths.db_path())
        try:
            self.old_version = conn.execute("SELECT MAX(version) FROM schema_version").fetchone()[0]
            self.workflow_id = conn.execute("SELECT id FROM workflow WHERE key = 'upgrade-plan'").fetchone()[0]
            self.old_events = conn.execute("SELECT COUNT(*) FROM event").fetchone()[0]
            self.old_hashes = [r[0] for r in conn.execute(
                "SELECT content_hash FROM workflow_revision WHERE workflow_id = ? ORDER BY revision", (self.workflow_id,))]
        finally:
            conn.close()

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def test_it_migrates_to_the_current_schema_and_keeps_every_row(self) -> None:
        self.assertLess(self.old_version, LATEST)
        conn = db.connect()
        try:
            self.assertEqual(migrations.current_version(conn), LATEST)
            wf = store.get_workflow(conn, self.workflow_id)
            hashes = [r[0] for r in conn.execute(
                "SELECT content_hash FROM workflow_revision WHERE workflow_id = ? ORDER BY revision", (self.workflow_id,))]
            bindings = [tuple(r) for r in conn.execute(
                "SELECT node_id, kanban_task_id FROM node_task_binding WHERE workflow_id = ?", (self.workflow_id,))]
            events = conn.execute("SELECT COUNT(*) FROM event").fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(wf["status"], "paused")
        self.assertEqual(hashes, self.old_hashes)
        self.assertEqual(bindings, [("draft", "t_old1")])
        self.assertGreaterEqual(events, self.old_events)
        # Opening it again changes nothing: the migration ran once.
        conn = db.connect()
        try:
            self.assertEqual(migrations.current_version(conn), LATEST)
        finally:
            conn.close()

    def test_a_copy_of_the_old_database_is_kept_before_it_is_migrated(self) -> None:
        db.connect().close()
        backups = sorted((paths.db_path().parent / migrations.BACKUP_DIR).glob("*.db"))
        self.assertEqual(len(backups), 1, backups)
        self.assertIn(f"schema{self.old_version}", backups[0].name)
        copy = sqlite3.connect(backups[0])
        try:
            self.assertEqual(copy.execute("SELECT MAX(version) FROM schema_version").fetchone()[0], self.old_version)
            self.assertEqual(copy.execute("SELECT status FROM workflow WHERE id = ?", (self.workflow_id,)).fetchone()[0],
                             "paused")
        finally:
            copy.close()
        # A current database is not copied again.
        db.connect().close()
        self.assertEqual(len(list((paths.db_path().parent / migrations.BACKUP_DIR).glob("*.db"))), 1)

    def test_the_pane_reads_it(self) -> None:
        snapshot = views.status(self.workflow_id)
        self.assertTrue(snapshot["ok"], snapshot.get("gaps"))
        [row] = [w for w in snapshot["workflows"] if w["workflow_id"] == self.workflow_id]
        self.assertEqual(row["status"], "paused")
        self.assertIn("t_old1", json.dumps(snapshot))

    def test_resume_then_start_again_never_makes_the_card_twice(self) -> None:
        ui = actions.Origin.ui(rpc="test", confirmed=True)
        resumed = actions.set_pause(self.workflow_id, origin=ui, paused=False)
        self.assertTrue(resumed["ok"], resumed["reason"])
        self.assertNotEqual(resumed["effect"]["status"], "paused")
        again = actions.create_tasks(self.workflow_id, origin=ui, node_ids=["draft"], assignees={"draft": "default"})
        self.assertEqual(self.board.tool_args("kanban_create"), [], again.get("reason"))

    def test_the_plan_takes_a_new_revision_and_the_new_features_work(self) -> None:
        ui = actions.Origin.ui(rpc="test", confirmed=True)
        conn = db.connect()
        try:
            graph = json.loads(conn.execute("SELECT graph FROM workflow_revision WHERE workflow_id = ? "
                                            "ORDER BY revision DESC LIMIT 1", (self.workflow_id,)).fetchone()[0])
        finally:
            conn.close()
        graph["nodes"][1]["title"] = "Review after the update"
        third = actions.define_workflow(origin=ui, key="upgrade-plan", graph=graph)
        self.assertTrue(third["ok"], third["reason"])
        self.assertEqual(third["revision"], 3)
        made = actions.create_project(origin=ui, name="After the update")
        self.assertTrue(made["ok"], made["reason"])
        written = settings.write(origin=ui, key="planner_instructions", value="Keep it short")
        self.assertTrue(written["ok"], written.get("reason"))


class BackupRules(unittest.TestCase):
    """A new database is not copied (nothing to lose), and only the newest copies are kept."""

    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-backup-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def test_a_new_database_is_not_copied(self) -> None:
        db.connect().close()
        self.assertFalse((paths.db_path().parent / migrations.BACKUP_DIR).exists())

    def test_only_the_newest_copies_are_kept(self) -> None:
        folder = paths.db_path().parent / migrations.BACKUP_DIR
        folder.mkdir(parents=True)
        for stamp in ("20260101T000000Z", "20260201T000000Z", "20260301T000000Z", "20260401T000000Z"):
            (folder / f"data-schema2-{stamp}.db").write_bytes(b"")
        _load(FIXTURES / "schema5-v0.4.0.sql")
        db.connect().close()
        kept = sorted(p.name for p in folder.glob("*.db"))
        self.assertEqual(len(kept), migrations.BACKUPS_KEPT, kept)
        self.assertTrue(any("schema5" in name for name in kept), kept)
        self.assertNotIn("data-schema2-20260101T000000Z.db", kept)


class From010Schema3(UpgradeFrom, unittest.TestCase):
    fixture = "schema3-v0.1.0.sql"


class From030Schema4(UpgradeFrom, unittest.TestCase):
    fixture = "schema4-v0.3.0.sql"


class From040Schema5(UpgradeFrom, unittest.TestCase):
    fixture = "schema5-v0.4.0.sql"

    def test_its_project_is_still_there_and_holds_the_plan(self) -> None:
        listed = {p["name"]: p for p in views.projects()["projects"]}
        self.assertIn("Upgrade project", listed)
        self.assertEqual(listed["Upgrade project"]["workflow_count"], 1)


class From0522Schema6(UpgradeFrom, unittest.TestCase):
    """The last release before 1.0.0: schema 7 adds the acceptance table; the old plan takes a verdict and a report."""
    fixture = "schema6-v0.5.22.sql"

    def test_its_project_is_still_there_and_holds_the_plan(self) -> None:
        listed = {p["name"]: p for p in views.projects()["projects"]}
        self.assertEqual(listed["Upgrade project"]["workflow_count"], 1)

    def test_the_old_plan_takes_a_verdict_and_reads_a_closing_report(self) -> None:
        from _support import rpc
        wid = views.status()["workflows"][0]["workflow_id"]
        self.assertIsNone(views.workflow_detail(wid)["verdict"], "an upgraded plan has no verdict, not an inferred one")
        out = rpc.record_verdict_handler({"workflow_id": wid, "verdict": "accepted", "confirmed": True})
        self.assertTrue(out["ok"], out)
        report = views.closing_report(wid)
        self.assertTrue(report["ok"], report)
        self.assertEqual(report["verdict"]["verdict"], "accepted")
        self.assertGreaterEqual(report["total"], 1)

    def test_its_limits_survive_a_mode_change(self) -> None:
        from _support import rpc
        wid = views.status()["workflows"][0]["workflow_id"]
        before = views.status(wid)["workflows"][0]["policy"]["limits"]
        rpc.policy_set_handler({"workflow_id": wid, "mode": "assisted", "confirmed": True})
        self.assertEqual(views.status(wid)["workflows"][0]["policy"]["limits"], before)


if __name__ == "__main__":
    unittest.main()
