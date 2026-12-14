"""The policy door: a person sets autonomy, and the engine records that they did.

Without this door every workflow stays Manual forever (`REQUIREMENTS.md` finding A13): the mode and its
limits can only be written by hand-editing SQLite, so a plan with more parallel cards than the Manual
limit allows can never start. The tests below pin the three things that make the door honest:

* it refuses without a literal ``true`` (a truthy string is not a click — same rule as every other door
  after commit ``cb23527``),
* it refuses an unknown mode instead of defaulting to something permissive,
* it leaves an audited decision behind, because "who widened autonomy, and when" is exactly the question
  an audit trail exists to answer.
"""

import os
import shutil
import tempfile
import unittest

from _support import db, events, policy, rpc, store


class PolicyDoor(unittest.TestCase):
    """One private database per test.

    ``_support`` points ``HERMES_ORCHESTRATOR_DATA`` at one directory for the whole process, and
    ``db.connect(create=True)`` opens that same file, so without a per-test directory the mode written
    by one test is the mode the next one asserts against — which is exactly how these four tests failed
    the first time. ``ActionCase`` isolates the same way for the same reason.
    """

    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-policy-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.conn = db.connect(create=True)

        def seed(conn):
            return store.ensure_workflow(conn, key="policy-door", title="Policy door")["id"]

        self.workflow_id = db.with_write(seed)

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    def test_refuses_without_literal_true(self):
        out = rpc.policy_set_handler({"workflow_id": self.workflow_id, "mode": "assisted"})
        self.assertFalse(out["ok"])
        self.assertIn("confirmed", out["error"])
        self.assertEqual(store.get_policy(self.conn, self.workflow_id)["mode"], policy.MANUAL)

    def test_refuses_a_truthy_string_instead_of_true(self):
        out = rpc.policy_set_handler(
            {"workflow_id": self.workflow_id, "mode": "assisted", "confirmed": "false"})
        self.assertFalse(out["ok"])
        self.assertEqual(store.get_policy(self.conn, self.workflow_id)["mode"], policy.MANUAL)

    def test_refuses_unknown_mode(self):
        out = rpc.policy_set_handler(
            {"workflow_id": self.workflow_id, "mode": "god", "confirmed": True})
        self.assertFalse(out["ok"])
        self.assertIn("mode", out["error"])

    def test_refuses_unknown_workflow(self):
        out = rpc.policy_set_handler(
            {"workflow_id": "wf-does-not-exist", "mode": "assisted", "confirmed": True})
        self.assertFalse(out["ok"])

    def test_sets_mode_and_audits_the_decision(self):
        out = rpc.policy_set_handler(
            {"workflow_id": self.workflow_id, "mode": "assisted", "confirmed": True})
        self.assertTrue(out["ok"], out)
        self.assertEqual(store.get_policy(self.conn, self.workflow_id)["mode"], policy.ASSISTED)
        rows = [dict(r) for r in self.conn.execute(
            "SELECT action, mode, allowed FROM policy_decision WHERE workflow_id = ?",
            (self.workflow_id,)).fetchall()]
        self.assertEqual(len(rows), 1, "one decision row per accepted change")
        self.assertEqual(rows[0]["allowed"], 1)
        self.assertEqual(rows[0]["action"], policy.ACTION_SET_POLICY)
        # The mode on the row is the mode the change came FROM, so an audit reader can tell which
        # limits were in force when the person widened them.
        self.assertEqual(rows[0]["mode"], policy.MANUAL)

    def test_writes_one_event_and_reports_the_effect_it_read_back(self):
        out = rpc.policy_set_handler(
            {"workflow_id": self.workflow_id, "mode": "autonomous", "confirmed": True})
        self.assertTrue(out["ok"], out)
        self.assertEqual(out["effect"]["mode"], policy.AUTONOMOUS)
        self.assertEqual(out["effect"]["unattended"], False)
        page = events.read_after(self.conn, after=0, limit=50)
        types = [row["type"] for row in page["events"]]
        self.assertIn("policy.set", types)

    def test_accepts_limits_and_reports_them(self):
        out = rpc.policy_set_handler({"workflow_id": self.workflow_id, "mode": "assisted",
                                      "limits": {"max_parallel_tasks": 6}, "confirmed": True})
        self.assertTrue(out["ok"], out)
        stored = store.get_policy(self.conn, self.workflow_id)["limits"]
        self.assertEqual(stored["max_parallel_tasks"], 6)

    def test_refuses_non_object_limits(self):
        out = rpc.policy_set_handler({"workflow_id": self.workflow_id, "mode": "assisted",
                                      "limits": [1, 2], "confirmed": True})
        self.assertFalse(out["ok"])
        self.assertEqual(store.get_policy(self.conn, self.workflow_id)["mode"], policy.MANUAL)


if __name__ == "__main__":
    unittest.main()
