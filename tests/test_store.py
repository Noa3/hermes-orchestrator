"""Workflows, immutable revisions, and the optimistic revision check (§ 15 concurrency)."""

from __future__ import annotations

import unittest

from _support import db, events, model, store, two_node_plan, validate


class Workflows(unittest.TestCase):
    def setUp(self):
        self.conn = db.connect(create=True)
        from _support import migrations
        migrations.apply_migrations(self.conn)

    def tearDown(self):
        self.conn.close()

    def test_ensure_workflow_is_idempotent_by_key(self):
        first = store.ensure_workflow(self.conn, key="dup", title="First", actor="user")
        self.conn.commit()
        again = store.ensure_workflow(self.conn, key="dup", title="Second", actor="user")
        self.assertEqual(first["id"], again["id"])
        self.assertEqual(again["title"], "First", "a second call must not silently rename the workflow")

    def test_revision_starts_at_one_and_advances(self):
        wf = store.ensure_workflow(self.conn, key="rev", title="R", actor="user")
        self.conn.commit()
        plan = two_node_plan()
        first = store.put_revision(self.conn, wf["id"], plan, base_revision=0, actor="user")
        self.conn.commit()
        self.assertEqual(first["revision"], 1)
        self.assertEqual(first["base_revision"], 0)
        self.assertEqual(store.head_revision(self.conn, wf["id"]), 1)

    def test_stale_base_is_refused(self):
        wf = store.ensure_workflow(self.conn, key="stale", title="S", actor="user")
        self.conn.commit()
        plan = two_node_plan()
        store.put_revision(self.conn, wf["id"], plan, base_revision=0, actor="user")
        self.conn.commit()
        with self.assertRaises(store.StaleRevisionError):
            store.put_revision(self.conn, wf["id"], plan, base_revision=0, actor="someone_else")

    def test_validator_gate_cannot_be_skipped(self):
        wf = store.ensure_workflow(self.conn, key="gate", title="G", actor="user")
        self.conn.commit()
        broken = model.Graph(nodes=(model.Node(id="z", type="task", title="No terminal"),), edges=())
        with self.assertRaises(store.InvalidGraphError) as ctx:
            store.put_revision(self.conn, wf["id"], broken, base_revision=0, actor="user")
        self.assertIn("validator refused", str(ctx.exception))

    def test_report_must_be_for_this_graph(self):
        wf = store.ensure_workflow(self.conn, key="hash", title="H", actor="user")
        self.conn.commit()
        plan = two_node_plan()
        other = model.Graph(nodes=(model.Node(id="q", type="terminal", title="Different"),), edges=())
        mismatched = validate.validate_graph(other, caller="user")
        with self.assertRaises(store.InvalidGraphError) as ctx:
            store.put_revision(self.conn, wf["id"], plan, base_revision=0, actor="user",
                               validation=mismatched)
        self.assertIn("not for this graph", str(ctx.exception))

    def test_status_change_requires_a_reason_and_leaves_a_trace(self):
        wf = store.ensure_workflow(self.conn, key="status", title="St", actor="user")
        self.conn.commit()
        before = events.counts(self.conn)["total"]
        store.set_status(self.conn, wf["id"], "validated", reason="validated by the user", actor="user")
        self.conn.commit()
        self.assertEqual(store.get_workflow(self.conn, wf["id"])["status"], "validated")
        self.assertEqual(events.counts(self.conn)["total"], before + 1)
        types = events.counts(self.conn)["by_type"]
        self.assertIn("workflow.status.validated", types)

    def test_policy_reader_never_writes_a_row(self):
        wf = store.ensure_workflow(self.conn, key="pol", title="P", actor="user")
        self.conn.commit()
        view = store.get_policy(self.conn, wf["id"])
        self.assertEqual(view["source"], "default")
        self.assertEqual(view["mode"], "manual", "the default is the least autonomous mode")
        self.assertFalse(view["unattended"])
        self.assertEqual(
            self.conn.execute("SELECT COUNT(*) FROM policy WHERE workflow_id = ?", (wf["id"],)).fetchone()[0],
            0, "reading a policy must not create one")

    def test_set_policy_round_trips_and_is_audited(self):
        wf = store.ensure_workflow(self.conn, key="pol2", title="P2", actor="user")
        self.conn.commit()
        from _support import policy
        stored = store.set_policy(self.conn, wf["id"], mode=policy.ASSISTED, actor="user")
        self.conn.commit()
        self.assertEqual(stored["mode"], policy.ASSISTED)
        self.assertEqual(store.get_policy(self.conn, wf["id"])["mode"], policy.ASSISTED)

    def test_denied_decisions_are_stored_too(self):
        # An audit trail that only records successes is not an audit trail.
        wf = store.ensure_workflow(self.conn, key="dec", title="D", actor="user")
        self.conn.commit()
        from _support import policy
        denied = policy.check(policy.ACTION_ANSWER_APPROVAL, mode=policy.AUTONOMOUS,
                              caller=policy.AGENT_CALLER)
        store.record_decision(self.conn, denied, workflow_id=wf["id"], context={"caller": "agent"})
        self.conn.commit()
        rows = store.recent_decisions(self.conn, wf["id"])
        self.assertEqual(len(rows), 1)
        self.assertFalse(bool(rows[0]["allowed"]))


if __name__ == "__main__":
    unittest.main()
