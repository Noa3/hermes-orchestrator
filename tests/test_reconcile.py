"""The Reconciler (ARCHITECTURE.md § 4, § 7, § 8, § 11), tested against a real board file.

Four claims are worth testing, and none of them is "the SQL ran":

  * a binding whose task the board no longer returns is reported, never silently re-created;
  * a create whose reply we lost is **re-bound** from the intent's recorded title — one match only, and
    no new task is ever written to the board by this module (I2);
  * the projection says *how* it knows (``basis``), so an inferred state cannot masquerade as a read;
  * ambiguity is refused. Guessing which of two identical titles is "ours" is how duplicate work ships.

The board is a SQLite file with the host's real column names, reached through ``kanban_view.board_path``
with the fixture path substituted. The column allow-list is exercised rather than bypassed: the marker
lives in ``tasks.body``, which ``kanban_view`` refuses to read, so the repair must rest on the title —
and that limitation is asserted as a stated gap, not hidden.
"""

from __future__ import annotations

import os
import shutil
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from _support import actions, db, events, kanban_view, reconcile, store
from _support import graph as make_graph

DDL = """
CREATE TABLE tasks (
    id TEXT PRIMARY KEY, title TEXT, assignee TEXT, status TEXT, priority INTEGER,
    created_by TEXT, created_at TEXT, started_at TEXT, completed_at TEXT,
    workspace_kind TEXT, branch_name TEXT, consecutive_failures INTEGER,
    claim_expires INTEGER, worker_pid INTEGER, session_id TEXT, body TEXT
);
CREATE TABLE task_links (parent_id TEXT NOT NULL, child_id TEXT NOT NULL, PRIMARY KEY (parent_id, child_id));
"""

NOW = "2026-12-01T10:00:00+00:00"

#: (id, title, assignee, status, consecutive_failures) — titles are chosen so one intent matches one
#: task and another matches two. ``body`` is filled on purpose: our reader must not see it.
BOARD_ROWS = [
    ("t-live", "Live task", "mica", "ready", 0),
    ("t-broken", "Broken task", "mica", "running", 3),
    ("t-recover", "Rebuild search index", "mica", "todo", 0),
    ("t-dup-a", "Duplicated title", "mica", "todo", 0),
    ("t-dup-b", "Duplicated title", "runa", "todo", 0),
]

DEFAULT_NODES = (("n1", "task", "Live task"), ("n2", "task", "Broken task"),
                 ("n3", "task", "Orphaned earlier"), ("n4", "task", "Never bound"),
                 ("end", "terminal", "Done"))
DEFAULT_EDGES = (("n1", "end"), ("n2", "end"), ("n3", "end"), ("n4", "end"))


def _write_board(path: Path) -> None:
    """One board file, committed before any test reads it."""
    conn = sqlite3.connect(path)
    conn.executescript(DDL)
    conn.executemany(
        "INSERT INTO tasks (id, title, assignee, status, created_at, consecutive_failures, body)"
        " VALUES (?, ?, ?, ?, ?, ?, ?)",
        [(tid, title, who, status, NOW, failures, "body carries the marker this reader cannot read")
         for tid, title, who, status, failures in BOARD_ROWS])
    conn.commit()
    conn.close()



class DeriveState(unittest.TestCase):
    """§ 8's node machine, as a total function over the nine statuses the host really has."""

    def test_every_real_status_derives_a_state(self) -> None:
        for status in reconcile.KANBAN_STATUSES:
            state, lease, basis = reconcile.derive({"status": status, "lease": {"state": "none"}})
            self.assertIsNotNone(state, f"{status} derived no state")
            self.assertNotEqual(state, "unknown", f"{status} was not recognised")
            self.assertEqual(basis, "read", f"{status} should be a read, not an inference")
            self.assertEqual(lease, "none")

    def test_archived_is_our_cancelled_because_kanban_has_no_cancelled_column(self) -> None:
        state, _lease, basis = reconcile.derive({"status": "archived", "lease": {"state": "none"}})
        self.assertEqual((state, basis), ("cancelled", "read"))

    def test_running_keeps_its_lease_label(self) -> None:
        state, lease, basis = reconcile.derive({"status": "running", "lease": {"state": "expired"}})
        self.assertEqual((state, lease, basis), ("running", "expired", "read"))

    def test_open_attention_blocks_the_node_and_says_inferred(self) -> None:
        state, _lease, basis = reconcile.derive({"status": "ready", "lease": {"state": "none"}},
                                                open_attention=True)
        self.assertEqual((state, basis), ("blocked", "inferred"))

    def test_breaker_count_is_our_failed_outcome(self) -> None:
        state, _lease, basis = reconcile.derive(
            {"status": "todo", "lease": {"state": "none"},
             "consecutive_failures": reconcile.FAILURE_LIMIT})
        self.assertEqual((state, basis), ("failed", "inferred"))

    def test_a_card_hermes_gave_up_on_reads_failed_even_below_the_breaker_count(self) -> None:
        """A15: Hermes force-trips a card on its own bounded policy (timeout, iteration budget) and parks it at
        consecutive_failures=1 — blocked, no block kind, the last run ended by the host. That is a failure, not a
        wait (kanban_db_dispatch._record_task_failure, force_trip)."""
        for outcome in ("timed_out", "crashed", "gave_up", "spawn_failed"):
            state, _lease, basis = reconcile.derive(
                {"status": "blocked", "block_kind": None, "consecutive_failures": 1, "lease": {"state": "none"},
                 "run": {"outcome": outcome, "status": outcome}})
            self.assertEqual((state, basis), ("failed", "inferred"), outcome)

    def test_a_worker_that_blocked_itself_after_an_earlier_failure_is_still_blocked(self) -> None:
        # The failure counter survives a retry; the worker's own kind-less block closes its run as "blocked".
        state, _lease, _basis = reconcile.derive(
            {"status": "blocked", "block_kind": None, "consecutive_failures": 1, "lease": {"state": "none"},
             "run": {"outcome": "blocked", "status": "blocked"}})
        self.assertEqual(state, "blocked")

    def test_a_card_waiting_for_an_answer_is_blocked_whatever_its_last_run_said(self) -> None:
        state, _lease, _basis = reconcile.derive(
            {"status": "blocked", "block_kind": "needs_input", "consecutive_failures": 1, "lease": {"state": "none"},
             "run": {"outcome": "timed_out"}})
        self.assertEqual(state, "blocked")

    def test_without_a_run_record_only_the_breaker_count_decides(self) -> None:
        state, _lease, _basis = reconcile.derive(
            {"status": "blocked", "block_kind": None, "consecutive_failures": 1, "lease": {"state": "none"}})
        self.assertEqual(state, "blocked", "an older board without task_runs: no guess")

    def test_done_beats_a_failure_count(self) -> None:
        state, _lease, _basis = reconcile.derive(
            {"status": "done", "lease": {"state": "none"}, "consecutive_failures": 5})
        self.assertEqual(state, "done")

    def test_unknown_status_is_not_forced_into_the_nearest_word(self) -> None:
        state, _lease, basis = reconcile.derive(
            {"status": "awaiting_witness", "lease": {"state": "none"}})
        self.assertEqual((state, basis), ("unknown", "inferred"))

    def test_missing_task_derives_nothing(self) -> None:
        self.assertEqual(reconcile.derive(None), (None, None, "read"))

    def test_failure_limit_matches_the_host_default(self) -> None:
        # hermes_cli/kanban_db_dispatch.py:38 — DEFAULT_FAILURE_LIMIT = 2. Aligning to it is the rule.
        self.assertEqual(reconcile.FAILURE_LIMIT, 2)


class _BoardFixture:
    """The board-file fixture, shared as a mixin so a subclass does not inherit the tests.

    `ReconcileSweep` and `DependencyDrift` both need a real SQLite board and the same binding
    helpers; putting them on a base `TestCase` would silently re-run every parent test under
    each subclass, which is how a suite quietly doubles and stops saying what it proved.
    """
    def setUp(self) -> None:
        self._data = tempfile.mkdtemp(prefix="hermes-orchestrator-reconcile-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data
        self.boards = Path(self._data) / "boards"
        self.boards.mkdir()
        _write_board(self.boards / "alpha.db")

        def fake_path(board: str | None = None) -> Path:
            slug = str(board or "alpha")
            path = self.boards / f"{slug}.db"
            if not path.exists():
                raise kanban_view.BoardUnavailable(f"no board {slug!r} in this test")
            return path

        patcher = mock.patch.object(kanban_view, "board_path", side_effect=fake_path)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.conn = db.connect(create=True)
        self.addCleanup(self.conn.close)

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data, ignore_errors=True)

    # --- fixtures ----------------------------------------------------------
    def make_workflow(self, *, nodes=DEFAULT_NODES, edges=DEFAULT_EDGES, board="alpha") -> str:
        """Write a workflow plus its head revision in one committed transaction."""
        plan = make_graph(nodes, edges)

        def run(conn):
            wid = store.ensure_workflow(conn, key=f"wf-{self.id()}", title="Reconcile flow",
                                        board=board)["id"]
            store.put_revision(conn, wid, plan, base_revision=0, actor="tester")
            return wid
        return str(db.with_write(run))

    def set_revision(self, wid: str, *, nodes, edges) -> None:
        def run(conn):
            head = store.head_revision(conn, wid)
            store.put_revision(conn, wid, make_graph(nodes, edges), base_revision=head,
                               actor="tester")
        db.with_write(run)

    def bind(self, wid: str, node_id: str, task_id: str) -> None:
        def run(conn):
            conn.execute(
                "INSERT OR REPLACE INTO node_task_binding (workflow_id, node_id, kanban_task_id,"
                " board, op_id, bound_at) VALUES (?, ?, ?, 'alpha', 'seed', ?)",
                (wid, node_id, task_id, NOW))
        db.with_write(run)

    def intent(self, wid: str, node_id: str, title: str, *, op="op-1", status="created") -> None:
        def run(conn):
            conn.execute(
                "INSERT INTO node_task_intent (op_id, workflow_id, node_id, deterministic_title,"
                " marker, status, kanban_task_id, created_at, updated_at)"
                " VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)",
                (op, wid, node_id, title, f"hermes-orchestrator:{wid}:{node_id}:abc", status, NOW, NOW))
        db.with_write(run)

    def attention(self, wid: str, node_id: str) -> None:
        def run(conn):
            actions.open_attention(conn, workflow_id=wid, node_id=node_id, kanban_task_id=None,
                                   cause_class="blocked_too_long", problem="blocked",
                                   observed_cause="quoted blocker")
        db.with_write(run)

    def board_task_ids(self) -> list[str]:
        conn = sqlite3.connect(self.boards / "alpha.db")
        try:
            return [r[0] for r in conn.execute("SELECT id FROM tasks ORDER BY id")]
        finally:
            conn.close()

    def rows_of(self, table: str, wid: str) -> list[sqlite3.Row]:
        return self.conn.execute(f"SELECT * FROM {table} WHERE workflow_id = ?", (wid,)).fetchall()

    def causes(self, out: dict) -> dict[str, str]:
        return {f["node_id"]: f["cause_class"] for f in out["findings"]}

    # --- the read ----------------------------------------------------------
class ReconcileSweep(_BoardFixture, unittest.TestCase):


    def test_bound_and_present_node_projects_a_read(self) -> None:
        wid = self.make_workflow(nodes=(("n1", "task", "Live task"), ("end", "terminal", "Done")),
                                 edges=(("n1", "end"),))
        self.bind(wid, "n1", "t-live")
        out = reconcile.sweep(self.conn, workflow_id=wid)
        self.assertEqual(out["workflows"][0]["found"], 1)
        self.assertEqual(out["findings"], [])
        projection = out["workflows"][0]["projections"]
        self.assertEqual([p["derived_state"] for p in projection], ["ready"])
        self.assertEqual(projection[0]["basis"], "read")

    def test_a_binding_to_a_missing_task_is_reported_not_repaired(self) -> None:
        wid = self.make_workflow()
        self.bind(wid, "n1", "t-gone")
        out = reconcile.sweep(self.conn, workflow_id=wid)
        self.assertEqual(self.causes(out).get("n1"), reconcile.CAUSE_TASK_GONE)
        self.assertIn("t-gone", out["workflows"][0]["missing"])
        self.assertNotIn("t-gone", self.board_task_ids())
        self.assertEqual(out["counts"]["repaired"], 0)

    def test_open_attention_makes_the_projection_say_blocked(self) -> None:
        wid = self.make_workflow()
        self.bind(wid, "n1", "t-live")
        self.attention(wid, "n1")
        out = reconcile.sweep(self.conn, workflow_id=wid)
        projection = out["workflows"][0]["projections"][0]
        self.assertEqual((projection["derived_state"], projection["basis"]), ("blocked", "inferred"))

    def test_a_tripped_breaker_is_a_contract_outcome_not_a_read(self) -> None:
        wid = self.make_workflow()
        self.bind(wid, "n2", "t-broken")
        out = reconcile.sweep(self.conn, workflow_id=wid)
        projection = out["workflows"][0]["projections"][0]
        self.assertEqual((projection["derived_state"], projection["basis"]), ("failed", "inferred"))

    def test_a_binding_outside_the_revision_is_an_orphan(self) -> None:
        wid = self.make_workflow()
        self.bind(wid, "n-gone", "t-live")
        out = reconcile.sweep(self.conn, workflow_id=wid)
        orphans = [f for f in out["findings"] if f["cause_class"] == reconcile.CAUSE_ORPHAN_TASK]
        self.assertEqual([f["node_id"] for f in orphans], ["n-gone"])
        self.assertEqual(orphans[0]["kanban_task_id"], "t-live")
        self.assertIn("outside the current plan", orphans[0]["recommendation"])

    def test_an_unreadable_board_is_reported_once_instead_of_as_twelve_missing_tasks(self) -> None:
        wid = self.make_workflow(board="nowhere")
        self.bind(wid, "n1", "t-live")
        self.intent(wid, "n2", "Rebuild search index")
        out = reconcile.sweep(self.conn, workflow_id=wid)
        self.assertTrue(any("no board" in g for g in out["gaps"]), out["gaps"])
        self.assertEqual(out["workflows"][0]["found"], 0)
        causes = [f["cause_class"] for f in out["findings"]]
        self.assertEqual(causes.count(reconcile.CAUSE_BOARD_UNREACHABLE), 1)
        # The two claims we must not make without a board read: the task is gone, the create failed.
        self.assertNotIn(reconcile.CAUSE_TASK_GONE, causes)
        self.assertNotIn(reconcile.CAUSE_INTENT_NOT_LANDED, causes)
        # What our own database does prove, it still says.
        self.assertIn(reconcile.CAUSE_UNBOUND_NODE, causes)
        down = next(f for f in out["findings"] if f["cause_class"] == reconcile.CAUSE_BOARD_UNREACHABLE)
        self.assertIn("absence is not evidence", down["recommendation"])
        projections = {p["node_id"]: p for p in out["workflows"][0]["projections"]}
        self.assertEqual((projections["n1"]["derived_state"], projections["n1"]["basis"]),
                         ("unknown", "inferred"))

    def test_sweep_prices_its_own_reads_and_names_what_it_cannot_see(self) -> None:
        wid = self.make_workflow()
        self.bind(wid, "n1", "t-live")
        out = reconcile.sweep(self.conn, workflow_id=wid)
        self.assertGreaterEqual(out["cost"]["board_reads"], 1)
        self.assertGreaterEqual(out["cost"]["board_listings"], 1)
        gaps = " ".join(out["honesty"]["gaps"])
        self.assertIn("tasks.body", gaps)
        self.assertIn("500", gaps)
        self.assertEqual(out["honesty"]["confidence"], "read")

    # --- the repair --------------------------------------------------------
    def test_a_lost_create_reply_is_re_bound_from_the_intent_title(self) -> None:
        wid = self.make_workflow()
        self.set_revision(wid, nodes=(("n1", "task", "Live task"), ("n2", "task", "Broken task"),
                                      ("n3", "task", "Rebuild search index"),
                                      ("end", "terminal", "Done")),
                          edges=(("n1", "end"), ("n2", "end"), ("n3", "end")))
        self.bind(wid, "n1", "t-live")
        self.bind(wid, "n2", "t-broken")
        self.intent(wid, "n3", "Rebuild search index")
        before = self.board_task_ids()

        out = db.with_write(lambda conn: reconcile.sweep(conn, workflow_id=wid, apply=True))
        self.assertEqual(out["counts"]["repaired"], 1)
        bound = {r["node_id"]: r["kanban_task_id"] for r in self.rows_of("node_task_binding", wid)}
        self.assertEqual(bound.get("n3"), "t-recover")
        intent = self.conn.execute("SELECT * FROM node_task_intent WHERE workflow_id = ?",
                                   (wid,)).fetchone()
        self.assertEqual(intent["status"], "bound")
        self.assertEqual(intent["kanban_task_id"], "t-recover")
        # The Reconciler cannot create work, so the board is the same set of tasks afterwards (I2).
        self.assertEqual(self.board_task_ids(), before)
        logged = self.conn.execute(
            "SELECT * FROM event WHERE type = 'orchestrator.binding.repaired' AND workflow_id = ?",
            (wid,)).fetchall()
        self.assertEqual(len(logged), 1)
        self.assertEqual(logged[0]["source"], "reconciler")
        projection = {p["node_id"]: p for p in out["workflows"][0]["projections"]}
        self.assertEqual(projection["n3"]["basis"], "inferred")

    def test_read_mode_reports_the_repair_it_would_make_and_writes_nothing(self) -> None:
        wid = self.make_workflow()
        self.intent(wid, "n4", "Live task")
        out = reconcile.sweep(self.conn, workflow_id=wid, apply=False)
        self.assertEqual(out["counts"]["repaired"], 1)
        self.assertEqual(self.rows_of("node_task_binding", wid), [])
        self.assertEqual(self.rows_of("projection", wid), [])
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM event").fetchone()[0], 0)

    def test_ambiguity_is_refused_rather_than_guessed(self) -> None:
        wid = self.make_workflow(nodes=(("n4", "task", "Never bound"), ("end", "terminal", "Done")),
                                 edges=(("n4", "end"),))
        self.intent(wid, "n4", "Duplicated title")
        out = db.with_write(lambda conn: reconcile.sweep(conn, workflow_id=wid, apply=True))
        self.assertEqual(self.causes(out).get("n4"), reconcile.CAUSE_INTENT_AMBIGUOUS)
        self.assertEqual(out["counts"]["repaired"], 0)
        self.assertEqual(self.rows_of("node_task_binding", wid), [])
        finding = next(f for f in out["findings"] if f["node_id"] == "n4")
        self.assertEqual(sorted(finding["evidence"]["candidates"]), ["t-dup-a", "t-dup-b"])

    def test_an_intent_that_never_landed_is_named_as_such(self) -> None:
        wid = self.make_workflow()
        self.intent(wid, "n4", "Nothing on this board has that title")
        out = reconcile.sweep(self.conn, workflow_id=wid)
        by_node = self.causes(out)
        self.assertEqual(by_node.get("n4"), reconcile.CAUSE_INTENT_NOT_LANDED)
        # Without an intent we have no proof a same-titled task is ours, so it stays unbound.
        self.assertEqual(by_node.get("n1"), reconcile.CAUSE_UNBOUND_NODE)
        landed = next(f for f in out["findings"] if f["node_id"] == "n4")
        self.assertIn("op", landed["recommendation"])

    def test_apply_writes_the_projection_rows(self) -> None:
        wid = self.make_workflow()
        self.bind(wid, "n1", "t-live")
        db.with_write(lambda conn: reconcile.sweep(conn, workflow_id=wid, apply=True))
        rows = {r["node_id"]: r for r in self.rows_of("projection", wid)}
        self.assertEqual(rows["n1"]["derived_state"], "ready")
        self.assertTrue(rows["n1"]["seen_at"])

    def test_sweep_without_an_id_skips_workflows_that_have_no_revision(self) -> None:
        wid = self.make_workflow()
        empty = str(db.with_write(
            lambda conn: store.ensure_workflow(conn, key="wf-empty", title="No revision")["id"]))
        out = reconcile.sweep(self.conn)
        self.assertIn(wid, out["workflow_ids"])
        self.assertNotIn(empty, out["workflow_ids"])
        self.assertEqual(out["counts"]["workflows"], len(out["workflow_ids"]))

    def test_repairs_are_loggable_through_the_event_cursor(self) -> None:
        wid = self.make_workflow()
        self.intent(wid, "n4", "Rebuild search index")
        db.with_write(lambda conn: reconcile.sweep(conn, workflow_id=wid, apply=True))
        page = events.read_after(self.conn, after=0, workflow_id=wid)
        self.assertIn("orchestrator.binding.repaired", [e["type"] for e in page["events"]])


class DependencyDrift(_BoardFixture, unittest.TestCase):
    """Parallel work that joins: the gate is a fact about the board, not an intention in the plan.

    Kanban holds a card in `todo` because of rows in `task_links`. The plan says "these three, then that
    one"; if the link is missing — never made, or lost when a card was archived — the dispatcher sees a
    ready card and starts the next step while its predecessors are still running. The Reconciler is the
    only thing in this plugin that would notice, so it compares the two and says so.
    """

    JOIN_NODES = (("p", "task", "Split the brief"), ("fan", "parallel", "Three at once"),
                  ("x", "task", "Research vendors"), ("y", "task", "Research pricing"),
                  ("join", "merge", "Bring it together"), ("z", "task", "Write the brief"),
                  ("end", "terminal", "Done"))
    JOIN_EDGES = (("p", "fan"), ("fan", "x"), ("fan", "y"), ("x", "join"), ("y", "join"),
                  ("join", "z"), ("z", "end"))

    def _join_workflow(self) -> str:
        wid = self.make_workflow(nodes=self.JOIN_NODES, edges=self.JOIN_EDGES)
        for node, task in (("p", "t-live"), ("x", "t-recover"), ("y", "t-broken"),
                           ("z", "t-dup-a")):
            self.bind(wid, node, task)
        return wid

    def _link(self, parent_id: str, child_id: str) -> None:
        conn = sqlite3.connect(self.boards / "alpha.db")
        conn.execute("INSERT OR REPLACE INTO task_links (parent_id, child_id) VALUES (?, ?)",
                     (parent_id, child_id))
        conn.commit()
        conn.close()

    def _drift(self, wid: str) -> list[dict]:
        rep = reconcile.sweep_workflow(self.conn, wid, board="alpha")
        return [f for f in rep["findings"] if f["cause_class"] == "dependency_drift"]

    def test_every_gated_card_is_reported_when_the_links_are_missing(self) -> None:
        """The dangerous direction, three times over: the plan gates x, y and z; the board gates none.

        Asserting only `z` would have been the tidy story and a worse test — the parallel branches are
        just as exposed as the card after the join, and the report says all three.
        """
        drift = self._drift(self._join_workflow())
        self.assertEqual([d["node_id"] for d in drift], ["x", "y", "z"])
        by_node = {d["node_id"]: d["evidence"] for d in drift}
        self.assertEqual(by_node["x"]["expected_parents"], ["t-live"])
        self.assertEqual(by_node["z"]["expected_parents"], ["t-broken", "t-recover"])
        self.assertEqual(by_node["z"]["missing_from_board"], ["t-broken", "t-recover"])
        self.assertEqual(by_node["z"]["plan_ancestors"], ["x", "y"],
                         "the join and the parallel node are geometry, not ancestors")
        self.assertIn("dispatched before", drift[0]["recommendation"])

    def test_the_plan_being_matched_on_the_board_is_quiet(self) -> None:
        """All four planned links present: no dependency finding, and no invented one."""
        wid = self._join_workflow()
        for parent, child in (("t-live", "t-recover"), ("t-live", "t-broken"),
                              ("t-recover", "t-dup-a"), ("t-broken", "t-dup-a")):
            self._link(parent, child)
        self.assertEqual(self._drift(wid), [])

    def test_an_extra_link_is_reported_as_information_not_as_a_missing_gate(self) -> None:
        """Someone linked a fourth card by hand. That is drift, and it is not the dangerous kind."""
        wid = self._join_workflow()
        for parent, child in (("t-live", "t-recover"), ("t-live", "t-broken"),
                              ("t-recover", "t-dup-a"), ("t-broken", "t-dup-a"),
                              ("t-live", "t-dup-a")):
            self._link(parent, child)
        drift = self._drift(wid)
        self.assertEqual([d["node_id"] for d in drift], ["z"])
        ev = drift[0]["evidence"]
        self.assertEqual(ev["missing_from_board"], [])
        self.assertEqual(ev["extra_on_board"], ["t-live"])
        self.assertIn("never removed by this plugin", drift[0]["recommendation"])

    def test_a_card_with_no_planned_dependency_is_not_compared(self) -> None:
        """Nothing to expect means nothing to report — a free-standing card is not drift."""
        wid = self.make_workflow()
        self.bind(wid, "n1", "t-live")
        self.bind(wid, "n2", "t-broken")
        self.assertEqual(self._drift(wid), [])


if __name__ == "__main__":  # pragma: no cover
    unittest.main()
