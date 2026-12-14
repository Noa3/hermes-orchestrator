"""Every mutating path replays or conflicts; it never guesses (§ 15)."""

from __future__ import annotations

import unittest

from _support import db, idempotency, migrations


class Idempotency(unittest.TestCase):
    def setUp(self):
        self.conn = db.connect(create=True)
        migrations.apply_migrations(self.conn)

    def tearDown(self):
        self.conn.close()

    def test_same_key_same_request_replays_the_stored_result(self):
        op = idempotency.derive_op_id("wf_1", "apply", "rev3", "user")
        first = idempotency.begin(self.conn, op_id=op, caller="user", request={"revision": 3})
        self.assertIsNone(first["replay"])
        idempotency.complete(self.conn, op, {"revision": 3, "applied": True})
        self.conn.commit()
        again = idempotency.begin(self.conn, op_id=op, caller="user", request={"revision": 3})
        self.assertEqual(again["replay"], {"revision": 3, "applied": True})

    def test_same_key_different_request_is_a_conflict(self):
        op = "op-conflict"
        idempotency.begin(self.conn, op_id=op, caller="user", request={"a": 1})
        idempotency.complete(self.conn, op, {"ok": True})
        self.conn.commit()
        with self.assertRaises(idempotency.ConflictError):
            idempotency.begin(self.conn, op_id=op, caller="user", request={"a": 2})

    def test_failure_is_recorded_and_visible(self):
        op = "op-fail"
        idempotency.begin(self.conn, op_id=op, caller="agent", request={"a": 1})
        idempotency.fail(self.conn, op, "board unavailable")
        self.conn.commit()
        row = idempotency.peek(self.conn, op)
        self.assertEqual(row["state"], "failed")
        self.assertIn("board unavailable", row["error"])

    def test_a_retry_of_a_failed_attempt_starts_its_own_clock(self):
        # Keeping the failed attempt's created_at made the retry look stale from its first moment — and a
        # stale claim is one a second caller may reclaim while the retry is still running.
        op = "op-retry"
        idempotency.begin(self.conn, op_id=op, caller="user", request={"a": 1})
        self.conn.execute("UPDATE idempotency_key SET created_at = '2026-01-01T00:00:00+00:00' WHERE op_id = ?",
                          (op,))
        idempotency.fail(self.conn, op, "refused")
        idempotency.begin(self.conn, op_id=op, caller="user", request={"a": 1})
        self.conn.commit()
        row = idempotency.peek(self.conn, op)
        self.assertEqual(row["state"], "started")
        self.assertGreater(row["created_at"], "2026-01-01T00:00:00+00:00")

    def test_derived_ids_are_stable_and_distinct(self):
        self.assertEqual(idempotency.derive_op_id("a", "b"), idempotency.derive_op_id("a", "b"))
        self.assertNotEqual(idempotency.derive_op_id("a", "b"), idempotency.derive_op_id("a", "c"))

    def test_request_hash_ignores_key_order(self):
        self.assertEqual(idempotency.request_hash({"a": 1, "b": 2}),
                         idempotency.request_hash({"b": 2, "a": 1}))

    def test_peek_of_an_unknown_key_is_none_not_an_error(self):
        self.assertIsNone(idempotency.peek(self.conn, "never-seen"))


if __name__ == "__main__":
    unittest.main()
