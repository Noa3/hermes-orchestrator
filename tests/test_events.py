"""The event log: append-only, cursor-paged, redacted (§ 6)."""

from __future__ import annotations

import unittest

from _support import db, events, migrations


class EventLog(unittest.TestCase):
    def setUp(self):
        self.conn = db.connect(create=True)
        migrations.apply_migrations(self.conn)

    def tearDown(self):
        self.conn.close()

    def _append(self, n, **fields):
        for i in range(n):
            events.append_event(self.conn, source="test", type="test.tick", source_ref=str(i), **fields)
        self.conn.commit()

    def test_cursor_paging_is_exhaustive_and_ordered(self):
        self._append(events.DEFAULT_PAGE + 12)
        first = events.read_after(self.conn, after=0)
        self.assertEqual(len(first["events"]), events.DEFAULT_PAGE)
        self.assertTrue(first["has_more"])
        second = events.read_after(self.conn, after=first["next_cursor"])
        ids = [e["id"] for e in first["events"]] + [e["id"] for e in second["events"]]
        self.assertEqual(len(ids), len(set(ids)), "a cursor must never re-serve a row")
        self.assertEqual(ids, sorted(ids))
        self.assertEqual(len(ids), events.DEFAULT_PAGE + 12)
        self.assertFalse(second["has_more"])

    def test_page_size_is_bounded(self):
        self._append(3)
        self.assertLessEqual(events.read_after(self.conn, after=0, limit=10_000)["page_size"],
                             events.MAX_PAGE)

    def test_filtering_by_type_and_workflow(self):
        events.append_event(self.conn, source="test", type="a.one")
        events.append_event(self.conn, source="test", type="b.two", workflow_id="wf_x")
        self.conn.commit()
        only_a = events.read_after(self.conn, after=0, types=("a.one",))
        self.assertEqual([e["type"] for e in only_a["events"]], ["a.one"])
        wf_only = events.read_after(self.conn, after=0, workflow_id="wf_x")
        self.assertEqual([e["type"] for e in wf_only["events"]], ["b.two"])

    def test_privacy_bearing_payload_keys_never_reach_the_database(self):
        events.append_event(self.conn, source="test", type="a.secret",
                            payload={"worker_pid": 42, "workspace_path": "/home/who/where",
                                     "authorization": "Bearer abc", "note": "kept"})
        self.conn.commit()
        row = self.conn.execute("SELECT payload FROM event ORDER BY id DESC LIMIT 1").fetchone()
        stored = row["payload"]
        for leak in ("/home/who/where", "Bearer abc"):
            self.assertNotIn(leak, stored)
        self.assertIn("workspace_path_redacted", stored)
        self.assertIn("kept", stored)

    def test_long_strings_are_truncated_not_rejected(self):
        events.append_event(self.conn, source="test", type="a.long", payload={"note": "x" * 5000})
        self.conn.commit()
        row = self.conn.execute("SELECT payload FROM event ORDER BY id DESC LIMIT 1").fetchone()
        self.assertLess(len(row["payload"]), 2000)

    def test_latest_cursor_matches_counts(self):
        self._append(4)
        self.assertEqual(events.latest(self.conn), events.counts(self.conn)["latest_cursor"])


if __name__ == "__main__":
    unittest.main()
