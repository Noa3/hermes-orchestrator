"""Migration 4, applied to a database that was already on migration 3.

`TESTING.md` category 14 carried this as a gap for one honest reason: there was only one schema generation
to upgrade *from*, so "applies forward without losing rows" was a claim nothing could test. Migration 4 —
`assignment_choice`, the row that records a person picking an agent for a node — is the second generation,
so the promise is now testable and this file is what it costs to keep it.

What matters here is not that the new table appears. Any `CREATE TABLE` does that. What matters is that the
upgrade happens to a database **that already has rows in it**, and that every row a person could point at
is still there afterwards, because this plugin's whole claim is that its log and its decisions are a
history rather than a cache.
"""

from __future__ import annotations

import json
import os
import shutil
import tempfile
import unittest
from unittest import mock

from _support import graph as make_graph, two_node_plan  # noqa: F401  (imported first: sets data env)

from orchestrator import db, events, migrations, policy, store


class MigrationUpgradeCase(unittest.TestCase):

    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-upgrade-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.addCleanup(self._restore)

    def _restore(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._data_dir, ignore_errors=True)

    # --- the upgrade itself ---------------------------------------------------

    def test_a_version_three_database_gains_the_table_without_losing_its_history(self) -> None:
        # 1. a database as it stood before migration 4 existed
        with mock.patch.object(migrations, "LATEST_VERSION", 3), \
                mock.patch.object(migrations, "MIGRATIONS", list(migrations.MIGRATIONS[:3])):
            conn = db.connect(create=True)
        self.assertEqual(migrations.current_version(conn), 3)
        self.assertIsNone(conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='assignment_choice'").fetchone(),
            "the table must genuinely not exist yet, or this test proves nothing")

        # 2. the rows a real installation would have accumulated
        wid = db.with_write(lambda c: store.ensure_workflow(
            c, key="brief:upgrade", title="Plan from before the upgrade", board="ops",
            actor="tester")["id"])
        db.with_write(lambda c: store.put_revision(c, wid, two_node_plan(), base_revision=0,
                                                   actor="tester"))
        db.with_write(lambda c: store.set_policy(c, wid, mode="assisted", limits={"max_nodes": 9},
                                                 actor="tester"))
        decision = policy.check(policy.ACTION_APPLY_REVISION, mode="assisted",
                                caller=policy.AGENT_CALLER)
        db.with_write(lambda c: store.record_decision(c, decision, workflow_id=wid,
                                                      context={"why": "before the upgrade"}))
        db.with_write(lambda c: events.append_event(
            c, source="ui", source_ref="rpc:test", type="orchestrator.workflow.defined",
            workflow_id=wid, actor="tester", reason="the plan as it was",
            payload={"revision": 1}))
        before = self._census(conn)
        conn.close()

        # 3. the upgrade a running install performs on its next start
        conn = db.connect(create=True)
        self.assertEqual(migrations.current_version(conn), migrations.LATEST_VERSION)
        self.assertTrue(conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='assignment_choice'").fetchone())
        self.assertEqual(self._census(conn), before,
                         "an upgrade must not touch a row the old schema could hold")

        # 4. the old data still *reads* through the code that depends on it
        row = store.get_workflow(conn, wid)
        self.assertEqual(row["title"], "Plan from before the upgrade")
        self.assertEqual((row.get("head_revision") or {}).get("revision"), 1)
        self.assertEqual(store.get_policy(conn, wid)["mode"], "assisted")
        self.assertEqual(store.get_policy(conn, wid)["limits"]["max_nodes"], 9)
        self.assertEqual(store.recent_decisions(conn, wid)[0]["action"], policy.ACTION_APPLY_REVISION)
        self.assertEqual(events.read_after(conn, workflow_id=wid)["events"][0]["type"],
                         "orchestrator.workflow.defined")
        self.assertEqual(store.list_assignments(conn, wid), [], "the new table starts empty")
        conn.close()

    def test_re_running_the_upgrade_changes_nothing_a_second_time(self) -> None:
        """Two processes at one file: the gateway and a CLI both call this on start."""
        conn = db.connect(create=True)
        first = self._census(conn)
        again = migrations.apply_migrations(conn)
        self.assertEqual(again, migrations.LATEST_VERSION)
        self.assertEqual(self._census(conn), first)
        self.assertEqual(
            [int(r[0]) for r in conn.execute("SELECT version FROM schema_version ORDER BY version")],
            list(range(1, migrations.LATEST_VERSION + 1)),
            "one bookkeeping row per migration, or the next upgrade cannot tell where it is")
        conn.close()

    def test_the_declared_version_is_the_last_migration_and_not_a_hand_written_number(self) -> None:
        """`LATEST_VERSION` is derived from the list, so the number cannot drift from the schema."""
        self.assertEqual(migrations.LATEST_VERSION, migrations.MIGRATIONS[-1][0])
        self.assertEqual([v for v, _n, _r in migrations.MIGRATIONS],
                         list(range(1, len(migrations.MIGRATIONS) + 1)),
                         "migration numbers must be consecutive: apply_migrations skips by number")

    def test_a_choice_survives_the_restart_that_follows_an_upgrade(self) -> None:
        """The row a person made, read back after the plugin starts again.

        It cannot be recorded *before* migration 4 — the table is what migration 4 introduces — so the
        honest version of this test is the next thing that actually happens to a real install: the upgrade
        runs, the gateway restarts, and the choice someone made has to still be there, because it is the
        evidence `create_tasks` leans on for "a human picked this agent".
        """
        conn = db.connect(create=True)
        wid = db.with_write(lambda c: store.ensure_workflow(
            c, key="brief:keep", title="Kept", board="ops", actor="tester")["id"])
        db.with_write(lambda c: store.put_revision(c, wid, two_node_plan(), base_revision=0,
                                                   actor="tester"))
        db.with_write(lambda c: store.record_assignment(
            c, workflow_id=wid, node_id="n1", assignee="coder", revision=1, chosen_by="noa",
            door="ui", source_ref="rpc:assign_agent"))
        before = self._census(conn)
        self.assertEqual(migrations.apply_migrations(conn), migrations.LATEST_VERSION,
                         "already current: the upgrade must say so and change nothing")
        self.assertEqual(self._census(conn), before)
        conn.close()
        conn = db.connect(create=True)
        kept = store.active_assignment(conn, wid, "n1")
        self.assertEqual((kept["assignee"], kept["chosen_by"], kept["door"]), ("coder", "noa", "ui"))
        conn.close()

    # --- helpers -------------------------------------------------------------

    def _census(self, conn) -> dict:
        """Every row count that must be untouched by an additive migration."""
        # Everything the schema already held. `assignment_choice` is what the upgrade adds and
        # `schema_version` is the bookkeeping, so both are expected to change and are left out.
        tables = ("workflow", "workflow_revision", "node_task_binding", "node_task_intent", "event",
                  "policy_decision", "policy", "attempt", "attention", "projection", "preflight",
                  "idempotency_key")
        return {t: int(conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]) for t in tables}


if __name__ == "__main__":  # pragma: no cover
    unittest.main()
