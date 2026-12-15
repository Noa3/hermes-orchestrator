"""A backup on request (REQUIREMENTS 38.26): a consistent copy of the plugin database, made with SQLite's online
backup next to the copies taken before migrations, kept to the newest few, audited — and a copy that opens and
holds the plans, because a backup nobody can restore is not one."""

from __future__ import annotations

import os
import shutil
import sqlite3
import tempfile
import unittest

from _support import FakeBoard, actions, db, migrations, rpc

UI = actions.Origin.ui(rpc="test", confirmed=True)
PLAN = {"nodes": [{"id": "a", "type": "task", "title": "Write", "assignee": "coder"},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "a", "target": "end"}]}


class BackupNow(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-backup-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        db.connect(create=True).close()
        FakeBoard(assignees=("coder",), tasks=[]).patch(self)
        actions.define_workflow(origin=UI, key="kept", graph=PLAN)

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def folder(self):
        conn = db.connect()
        try:
            return migrations._database_file(conn).parent / migrations.BACKUP_DIR
        finally:
            conn.close()

    def test_without_a_click_nothing_is_copied(self) -> None:
        out = rpc.backup_now_handler({})
        self.assertFalse(out["ok"])
        self.assertFalse(self.folder().exists() and any(self.folder().iterdir()))

    def test_the_copy_opens_and_holds_the_plans_and_is_audited(self) -> None:
        out = rpc.backup_now_handler({"confirmed": True})
        self.assertTrue(out["ok"], out)
        copy = self.folder() / out["effect"]["file"]
        self.assertTrue(copy.is_file())
        check = sqlite3.connect(f"file:{copy}?mode=ro", uri=True)
        try:
            self.assertEqual(check.execute("PRAGMA integrity_check").fetchone()[0], "ok")
            self.assertEqual(check.execute("SELECT key FROM workflow").fetchall(), [("kept",)])
        finally:
            check.close()
        conn = db.connect()
        try:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM event WHERE type = 'backup.created'").fetchone()[0], 1)
        finally:
            conn.close()

    def test_the_newest_five_are_kept_and_migration_copies_are_left_alone(self) -> None:
        self.folder().mkdir(parents=True, exist_ok=True)
        migration_copy = self.folder() / "data-schema5-20260101T000000Z.db"
        migration_copy.write_bytes(b"")
        names = []
        for n in range(7):
            out = migrations.backup_now(stamp=f"20261215T0{n}0000Z")
            self.assertTrue(out["ok"], out)
            names.append(out["file"])
        manual = sorted(p.name for p in self.folder().glob("*-manual-*.db"))
        self.assertEqual(manual, sorted(names[-5:]))
        self.assertTrue(migration_copy.exists())


if __name__ == "__main__":
    unittest.main()
