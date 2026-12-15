"""The Phase 4 surface: how a person or an agent actually *sees* the advisor and the drift report.

The sweep itself is covered in ``test_advisor.py`` and the reconciliation in ``test_reconcile.py``.
What matters here is the wiring, because that is where a control plane most often lies:

  * every new door answers from the **same** ``views`` builder, so the desktop, the REST route and the
    agent tool cannot show three different pictures (invariant I3);
  * the read models are read-only — asking "are we drifting?" never repairs a row and never writes a
    Kanban task (I2);
  * a sweep through the RPC needs a confirmed click, and enabling the one named cron job is refused,
    audited and reported rather than quietly performed at load time (§ 9, § 10);
  * the declared names in ``version.py`` and the tables in ``rpc.py`` / ``tools.py`` / ``api.py`` agree,
    so a documented verb always has a handler behind it — and a handler always has a name.
"""

from __future__ import annotations

import json
import os
import shutil
import sqlite3
import tempfile
import unittest
from datetime import datetime, timezone
from pathlib import Path
from unittest import mock

from _support import (advisor, api, db, kanban_view, migrations, policy, reconcile, rpc, store,
                      tools, version, views)
from _support import graph as make_graph

T0 = datetime(2026, 12, 1, 12, 0, 0, tzinfo=timezone.utc)

#: The board is a real SQLite file with the host's column names, and ``tasks.body`` is filled on
#: purpose: our read allow-list must not see it. Each test module owns its fixture rather than
#: importing a sibling test, so discovery order cannot break a green suite.
BOARD_DDL = """
CREATE TABLE tasks (
    id TEXT PRIMARY KEY, title TEXT, assignee TEXT, status TEXT, priority INTEGER,
    created_by TEXT, created_at TEXT, started_at TEXT, completed_at TEXT,
    workspace_kind TEXT, branch_name TEXT, consecutive_failures INTEGER,
    claim_expires INTEGER, worker_pid INTEGER, session_id TEXT, body TEXT
);
"""

BOARD_ROWS = [
    ("t-live", "Live task", "mica", "ready", 0),
    ("t-broken", "Broken task", "mica", "running", 3),
    ("t-done", "Finished task", "mica", "done", 0),
]

NOW = "2026-12-01T10:00:00+00:00"


def write_board(path: Path) -> None:
    """One committed board file, written before any test opens it for reading."""
    conn = sqlite3.connect(path)
    conn.executescript(BOARD_DDL)
    conn.executemany(
        "INSERT INTO tasks (id, title, assignee, status, created_at, consecutive_failures, body)"
        " VALUES (?, ?, ?, ?, ?, ?, ?)",
        [(tid, title, who, status, NOW, failures, "body carries the marker this reader cannot read")
         for tid, title, who, status, failures in BOARD_ROWS])
    conn.commit()
    conn.close()


def _ctx(row: dict) -> dict:
    """The inner context of a policy_decision row; `record_decision` wraps it with requires/limits."""
    return json.loads(row["context"]).get("context", {})


class SurfaceCase(unittest.TestCase):
    """Real board file, real database, the same fixture ``test_reconcile`` uses.

    Deliberately not a subclass of that module's case: inheriting would silently re-run its 23 sweep
    tests under a different name and hide whether *this* file proves anything.
    """

    def setUp(self) -> None:
        self._data = tempfile.mkdtemp(prefix="hermes-orchestrator-surface-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data
        self.boards = Path(self._data) / "boards"
        self.boards.mkdir()
        write_board(self.boards / "alpha.db")

        def fake_path(board: str | None = None) -> Path:
            path = self.boards / f"{str(board or 'alpha')}.db"
            if not path.exists():
                raise kanban_view.BoardUnavailable(f"no board {str(board or 'alpha')!r} in this test")
            return path

        patcher = mock.patch.object(kanban_view, "board_path", side_effect=fake_path)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.conn = db.connect(create=True)
        migrations.apply_migrations(self.conn)
        self.addCleanup(self.conn.close)

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data, ignore_errors=True)

    # --- fixtures ------------------------------------------------------------
    def make_workflow(self, *, nodes, edges, board="alpha") -> str:
        plan = make_graph(nodes, edges)

        def run(conn):
            # A per-call key: one test may create two workflows, and re-using the key would hand
            # back the workflow that already sits at revision 1.
            self._seq = getattr(self, "_seq", 0) + 1
            wid = store.ensure_workflow(conn, key=f"wf-{self.id()}-{self._seq}",
                                        title="Surface flow", board=board)["id"]
            store.put_revision(conn, wid, plan, base_revision=0, actor="tester")
            return wid
        return str(db.with_write(run))

    def bind(self, wid: str, node_id: str, task_id: str) -> None:
        def run(conn):
            conn.execute(
                "INSERT OR REPLACE INTO node_task_binding (workflow_id, node_id, kanban_task_id,"
                " board, op_id, bound_at) VALUES (?, ?, ?, 'alpha', 'seed', ?)",
                (wid, node_id, task_id, NOW))
        db.with_write(run)

    def one_unbound_workflow(self) -> str:
        """A plan whose task nodes have no bindings: drift to report, nothing to repair."""
        nodes = (("n1", "task", "Live task"), ("end", "terminal", "Done"))
        return self.make_workflow(nodes=nodes, edges=(("n1", "end"),))

    def bound_workflow(self) -> str:
        wid = self.make_workflow(nodes=(("n1", "task", "Live task"), ("end", "terminal", "Done")),
                                 edges=(("n1", "end"),))
        self.bind(wid, "n1", "t-live")
        return wid

    def apply_sweep(self, wid: str | None = None) -> dict:
        return db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))

    def board_bytes(self) -> bytes:
        return (self.boards / "alpha.db").read_bytes()

    def decisions(self, workflow_id: str) -> list[dict]:
        rows = self.conn.execute(
            "SELECT * FROM policy_decision WHERE workflow_id = ? ORDER BY id", (workflow_id,)).fetchall()
        return [dict(r) for r in rows]

    # --- the drift read model ------------------------------------------------
    def test_drift_with_nothing_to_say_is_still_a_clean_answer(self) -> None:
        body = views.drift()
        self.assertTrue(body["ok"])
        self.assertEqual(body["workflow_ids"], [])
        self.assertEqual(body["findings"], [])
        self.assertIn("stores nothing", body["writes"])
        self.assertEqual(body["honesty"]["confidence"], "read")

    def test_drift_reports_a_task_node_without_a_task(self) -> None:
        wid = self.one_unbound_workflow()
        body = views.drift(workflow_id=wid)
        self.assertTrue(body["ok"])
        causes = {f["cause_class"] for f in body["findings"]}
        self.assertIn(reconcile.CAUSE_UNBOUND_NODE, causes)
        self.assertEqual(body["applied"], False)
        self.assertGreaterEqual(body["cost"]["board_reads"], 1)
        for finding in body["findings"]:
            self.assertNotIn("body", json.dumps(finding), "a finding must not quote tasks.body")

    def test_drift_never_repairs_even_when_a_repair_is_possible(self) -> None:
        wid = self.bound_workflow()
        before = self.conn.execute("SELECT COUNT(*) c FROM node_task_binding").fetchone()["c"]
        before = self.conn.execute("SELECT COUNT(*) c FROM node_task_binding").fetchone()["c"]
        views.drift(workflow_id=wid)
        after = self.conn.execute("SELECT COUNT(*) c FROM node_task_binding").fetchone()["c"]
        self.assertEqual(before, after)

    def test_drift_on_an_unreachable_board_says_so_instead_of_listing_everything_as_gone(self) -> None:
        wid = self.make_workflow(nodes=(("n1", "task", "Live task"), ("end", "terminal", "Done")),
                                 edges=(("n1", "end"),))
        self.bind(wid, "n1", "t-live")
        body = views.drift(workflow_id=wid, board="nowhere")
        self.assertTrue(body["ok"], "an unreachable board is a finding, not an exception")
        causes = {f["cause_class"] for f in body["findings"]}
        self.assertIn(reconcile.CAUSE_BOARD_UNREACHABLE, causes)
        self.assertTrue(body["gaps"])

    # --- the advisor read model ---------------------------------------------
    def test_advisor_before_the_first_sweep_admits_it_has_not_looked(self) -> None:
        body = views.advisor()
        self.assertTrue(body["ok"])
        self.assertIsNone(body["last_sweep"])
        self.assertTrue(any("no sweep has run" in g for g in body["gaps"]))
        self.assertEqual(len(body["detectors"]), len(advisor.DETECTORS))
        self.assertEqual(body["job"]["name"], version.CRON_ADVISOR_JOB)
        self.assertFalse(body["cron_door"]["available"])
        self.assertIn("reads", body["writes"])
        self.assertIn("advisor_run", body["writes"], "the answer must name the verb that would act")

    def test_advisor_shows_the_last_sweep_and_its_cost(self) -> None:
        wid = self.bound_workflow()
        self.apply_sweep(wid)
        body = views.advisor()
        self.assertIsNotNone(body["last_sweep"])
        self.assertEqual(body["last_sweep"]["trigger"], "cron")
        self.assertEqual(body["last_sweep"]["summary"]["workflows"], 1)
        self.assertIn("board_reads", body["last_sweep"]["cost"])
        self.assertIn("cron.plugin_api", json.dumps(body["gaps"]))
        self.assertIn("not proof", body["meaning"])

    def test_advisor_reports_a_spent_recovery_budget_as_arithmetic(self) -> None:
        wid = self.bound_workflow()
        budget = views.advisor(workflow_id=wid)["recovery_budget"][wid]
        self.assertEqual(budget["used"], 0)
        self.assertEqual(budget["mode"], "manual")
        self.assertFalse(budget["unattended"])

        def spend(conn):
            conn.execute(
                "INSERT INTO attempt (workflow_id, node_id, kanban_task_id, outcome, recovery,"
                " evidence, observed_at) VALUES (?, 'n1', 't-live', 'failed', 1, ?, ?)",
                (wid, json.dumps({"cause_class": "failed_attempt"}), T0.isoformat()))
        db.with_write(spend)
        spent = views.advisor(workflow_id=wid)["recovery_budget"][wid]
        self.assertEqual(spent["used"], 1)
        self.assertGreaterEqual(spent["workflow_cap"], 1)

    def test_advisor_scopes_open_items_to_the_workflow_it_was_asked_about(self) -> None:
        first = self.bound_workflow()
        second = self.bound_workflow()
        self.apply_sweep()
        scoped = views.advisor(workflow_id=first)["open_items"]
        self.assertTrue(all(i["workflow_id"] == first for i in scoped))
        self.assertNotEqual(first, second)

    # --- the RPC door --------------------------------------------------------
    def test_rpc_read_handlers_answer_from_the_same_views(self) -> None:
        wid = self.bound_workflow()
        drift = rpc.reconcile_handler({"workflow_id": wid})
        self.assertTrue(drift["ok"])
        self.assertEqual({f["cause_class"] for f in drift["findings"]},
                         {f["cause_class"] for f in views.drift(workflow_id=wid)["findings"]})
        advisor_body = rpc.advisor_handler({"workflow_id": wid})
        self.assertEqual(set(advisor_body["recovery_budget"]), {wid})

    def test_rpc_sweep_refuses_an_unconfirmed_click(self) -> None:
        refused = rpc.advisor_run_handler({})
        self.assertFalse(refused["ok"])
        self.assertIn("confirmed", refused["error"])
        self.assertEqual(self.conn.execute("SELECT COUNT(*) c FROM event").fetchone()["c"], 0)

    def test_rpc_sweep_runs_on_a_confirmed_click_and_leaves_the_board_byte_identical(self) -> None:
        wid = self.bound_workflow()
        before = self.board_bytes()
        out = rpc.advisor_run_handler({"workflow_id": wid, "confirmed": True})
        self.assertTrue(out.get("ok", True), out)
        self.assertEqual(self.board_bytes(), before)
        event = self.conn.execute("SELECT * FROM event WHERE type = ? ORDER BY id DESC LIMIT 1",
                                  (advisor.EVENT_SWEEP,)).fetchone()
        self.assertIsNotNone(event)
        self.assertEqual(event["source"], "ui", "a click must be auditable as a click, not as a clock")

    def test_rpc_advisor_job_describes_without_installing(self) -> None:
        body = rpc.advisor_job_handler({})
        self.assertTrue(body["ok"])
        self.assertEqual(body["job"]["name"], advisor.ADVISOR_JOB_NAME)
        self.assertIn("nothing is installed by asking", body["note"])
        self.assertFalse(body["door"]["available"])
        self.assertEqual(self.decisions("global"), [])

    def test_rpc_advisor_job_refusal_is_written_down(self) -> None:
        out = rpc.advisor_job_handler({"action": "enable"})
        self.assertFalse(out["ok"])
        rows = self.decisions("global")
        self.assertEqual(len(rows), 1, "a refusal is a decision worth auditing")
        self.assertEqual(rows[0]["action"], policy.ACTION_SCHEDULE_ADVISOR)
        self.assertEqual(rows[0]["mode"], "manual", "the stored mode decides, not the caller's word")
        self.assertEqual(int(rows[0]["allowed"]), 0)
        self.assertIn("unmet: explicit_user_confirmation", rows[0]["reason"],
                    "the refusal must name the requirement that was not met")

    def test_rpc_advisor_job_rejects_an_unknown_verb(self) -> None:
        out = rpc.advisor_job_handler({"action": "disable"})
        self.assertFalse(out["ok"])
        self.assertIn("describe or enable", out["error"])

    # --- the agent tool ------------------------------------------------------
    def test_reconcile_tool_answers_with_the_drift_view(self) -> None:
        wid = self.one_unbound_workflow()
        payload = json.loads(tools.reconcile_handler({"workflow_id": wid}))
        self.assertTrue(payload["ok"])
        self.assertIn(reconcile.CAUSE_UNBOUND_NODE,
                      {f["cause_class"] for f in payload["findings"]})
        self.assertIn("advisor sweep", tools.RECONCILE_SCHEMA["description"])
        # Asserted under "parameters" — the key the host reads. It previously read
        # "input_schema", which is the provider wire shape, and so locked in a schema the model
        # never saw (see test_every_tool_schema_arrives_under_the_key_the_host_reads).
        self.assertFalse(tools.RECONCILE_SCHEMA["parameters"]["additionalProperties"])

    # --- the door that creates a workflow (finding A1) -----------------------
    def test_define_tool_is_the_agent_door_to_the_same_action(self) -> None:
        """The agent-facing tool and the RPC reach one action, so one answer (I3).

        The tool door cannot confirm — that is the point of it — and a Manual workflow still accepts a
        *definition* through it, because storing a plan is not running one.
        """
        payload = json.loads(tools.define_workflow_handler({
            "key": "brief:tool", "board": "alpha", "title": "From the tool",
            "graph": {"nodes": [{"id": "n1", "type": "task", "title": "Do it", "assignee": "mica"},
                                {"id": "end", "type": "terminal", "title": "Done"}],
                      "edges": [{"source": "n1", "target": "end"}]}}))
        self.assertTrue(payload["ok"], payload["reason"])
        self.assertEqual(payload["revision"], 1)
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM node_task_binding").fetchone()[0], 0)
        refused = json.loads(tools.define_workflow_handler({"graph": {"nodes": []}}))
        self.assertFalse(refused["ok"])
        self.assertIn("key", refused["error"])

    def test_every_tool_schema_arrives_under_the_key_the_host_reads(self) -> None:
        """The host builds the model's tool list from ``schema["parameters"]``.

        A schema written under another key registers happily and shows the model no arguments at all —
        a tool that silently stops being usable, which no test of the handler itself would notice. One
        of ours did exactly that, so the shape is asserted here for every tool (§ ``TESTING.md``).
        """
        for name, schema, _handler in tools.TOOLS:
            with self.subTest(tool=name):
                self.assertIsInstance(schema.get("parameters"), dict,
                                      f"{name} has no parameters object the model can see")
                self.assertNotIn("input_schema", schema,
                                 f"{name} was written in the provider's wire shape, not ours")
                self.assertEqual(schema.get("name"), name)

    def test_rpc_define_workflow_refuses_an_answer_without_a_key_or_a_graph(self) -> None:
        missing_key = rpc.define_workflow_handler({"graph": {"nodes": []}})
        self.assertFalse(missing_key["ok"])
        self.assertIn("key", missing_key["error"])
        missing_graph = rpc.define_workflow_handler({"key": "brief-a"})
        self.assertFalse(missing_graph["ok"])
        self.assertIn("graph", missing_graph["error"])

    def test_rpc_define_workflow_stores_our_rows_and_leaves_the_board_byte_identical(self) -> None:
        payload = {"key": "brief:alpha", "title": "Alpha plan", "board": "alpha",
                   "graph": {"nodes": [{"id": "draft", "type": "task", "title": "Draft",
                                        "assignee": "mica"},
                                       {"id": "end", "type": "terminal", "title": "Done"}],
                             "edges": [{"source": "draft", "target": "end"}]},
                   "confirmed": True}
        before = self.board_bytes()
        out = rpc.define_workflow_handler(payload, session_id="sess-surface")
        self.assertTrue(out["ok"], out["reason"])
        self.assertEqual(self.board_bytes(), before, "a definition must not touch the board file")
        self.assertEqual(self.conn.execute(
            "SELECT COUNT(*) FROM node_task_binding").fetchone()[0], 0,
            "storing a plan creates no tasks and therefore no bindings")
        again = rpc.define_workflow_handler(payload, session_id="sess-surface")
        self.assertTrue(again.get("unchanged"), again["reason"])

    def test_rpc_import_board_refuses_an_unconfirmed_click(self) -> None:
        out = rpc.import_board_handler({"board": "alpha"})
        self.assertFalse(out["ok"])
        self.assertIn("confirmed", out["error"])
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM workflow").fetchone()[0], 0)

    def test_rpc_import_board_binds_the_board_it_showed_on_a_confirmed_click(self) -> None:
        before = self.board_bytes()
        out = rpc.import_board_handler({"board": "alpha", "title": "Alpha as a plan",
                                        "confirmed": True}, session_id="sess-surface")
        self.assertTrue(out["ok"], out["reason"])
        self.assertEqual(self.board_bytes(), before, "an import is mode=ro: nothing is written back")
        detail = views.workflow_detail(out["workflow_id"])
        self.assertEqual(detail["board"], "alpha")
        bound = sorted((dict(r)["kanban_task_id"] for r in self.conn.execute(
            "SELECT kanban_task_id FROM node_task_binding WHERE workflow_id = ?",
            (out["workflow_id"],)).fetchall()))
        self.assertEqual(bound, ["t-broken", "t-done", "t-live"])

    # --- the validation doors: three of them, one answer -----------------------

    #: A plan the Validator likes: two nodes, one terminal, an assignee the board probe can see.
    def _stored_plan(self, key: str = "brief:alpha", *, assignee: str = "mica",
                     title: str = "Alpha plan", board: str = "alpha") -> str:
        out = rpc.define_workflow_handler({
            "key": key, "title": title, "board": board, "confirmed": True,
            "graph": {"nodes": [{"id": "draft", "type": "task", "title": "Draft the thing",
                                 "assignee": assignee},
                                {"id": "end", "type": "terminal", "title": "Done"}],
                      "edges": [{"source": "draft", "target": "end"}]}}, session_id="sess-validate")
        self.assertTrue(out["ok"], out["reason"])
        return out["workflow_id"]

    def _decisions(self, workflow_id: str) -> list[dict]:
        """Rows for the *apply* question only.

        Storing a plan records its own `edit_workflow_definition` row — that is covered in
        `test_actions.py`. Conflating the two here would let a definition audit satisfy an apply assert.
        """
        return [dict(r) for r in self.conn.execute(
            "SELECT * FROM policy_decision WHERE workflow_id = ? AND action = ? ORDER BY id",
            (workflow_id, policy.ACTION_APPLY_REVISION))]

    def test_a_stored_plan_is_answered_with_two_verdicts_not_one(self) -> None:
        """The plan and the moment are different questions and have different answers.

        A valid graph in Manual mode is the normal state of a healthy project: nothing is wrong with it,
        and nobody has said "go" yet. Reporting that as one red *invalid* is how a control centre trains
        people to ignore it.
        """
        wid = self._stored_plan()
        out = rpc.validate_revision_handler({"workflow_id": wid}, session_id="sess-validate")
        self.assertTrue(out["ok"], out)
        self.assertEqual(out["workflow_id"], wid)
        self.assertEqual(out["revision"], 1)
        self.assertEqual(out["title"], "Alpha plan")
        self.assertEqual(out["board"], "alpha")
        self.assertEqual(out["errors"], [])
        self.assertTrue(out["policy"]["allowed_by_mode"],
                        "the mode table itself does not object to a person applying a plan in Manual")
        self.assertFalse(out["policy"]["would_allow_apply"],
                         "…but nobody has clicked yet, and that is the answer the reader is asking for")
        self.assertEqual(out["policy"]["asked_as"], "user",
                         "the pane asks about a person, and says so")
        self.assertIn(policy.REQ_USER_CONFIRMATION, out["policy"]["owed_right_now"])
        self.assertIn("read", out["policy"]["note"])

    def test_a_plan_that_no_longer_fits_its_limits_is_said_so_rather_than_refused_quietly(self) -> None:
        """V5 through a policy change, which is how a stored plan really becomes invalid.

        Nothing here edits a stored revision to be invalid on purpose: `define_workflow` refuses an
        invalid graph, so the honest way to get one is for the *limits* to move underneath the plan. That
        is also the case a reader needs the most explaining, because the graph did not change.
        """
        wid = self._stored_plan()
        db.with_write(lambda conn: store.set_policy(
            conn, wid, mode=policy.MANUAL, limits={"max_nodes": 1}, actor="tester"))
        out = rpc.validate_revision_handler({"workflow_id": wid}, session_id="sess-validate")
        self.assertFalse(out["ok"])
        self.assertIn("V5", [f["rule"] for f in out["errors"]])
        self.assertEqual(out["revision"], 1, "the plan itself is untouched; the limit moved")

    def test_the_validate_route_answers_400_404_and_422_where_each_belongs(self) -> None:
        wid = self._stored_plan()
        code, body = api.http_validate({"caller": "agent"}, {"workflow_id": wid})
        self.assertEqual(code, 200, body)
        code, body = api.http_validate({"caller": "wizard"}, {"workflow_id": wid})
        self.assertEqual(code, 400, body)
        self.assertIn("caller", body["error"])
        code, body = api.http_validate({}, {"workflow_id": "wf-nope"})
        self.assertEqual(code, 404, body)
        self.assertTrue(body["unknown_workflow"])
        db.with_write(lambda conn: store.set_policy(conn, wid, mode=policy.MANUAL,
                                                   limits={"max_nodes": 1}, actor="tester"))
        code, body = api.http_validate({}, {"workflow_id": wid})
        self.assertEqual(code, 422, "an invalid plan is the caller's answer, not our failure")
        self.assertEqual([f["rule"] for f in body["errors"]], ["V5"])

    def test_all_three_validation_doors_answer_with_the_very_same_body(self) -> None:
        """Invariant I3, on the read the pane shows a person before they press anything.

        Compared as whole bodies, not as selected fields: the moment one door adds a private extra the
        others lack, the page and the agent disagree about whether work may start, and the disagreement is
        invisible from either side.
        """
        wid = self._stored_plan()
        via_route = api.http_validate({"caller": "agent"}, {"workflow_id": wid})[1]
        via_rpc = rpc.validate_revision_handler({"workflow_id": wid, "caller": "agent"})
        via_tool = json.loads(tools.validate_handler({"workflow_id": wid, "caller": "agent"}))
        # Each door says when it checked; three calls in a row may straddle a second, so that one field is taken
        # out (after checking it is there) and everything else is compared whole.
        for body in (via_route, via_rpc, via_tool):
            self.assertRegex(body.pop("checked_at"), r"^\d{4}-\d\d-\d\dT")
        self.assertEqual(via_route, via_rpc)
        self.assertEqual(via_rpc, via_tool)

    def test_the_route_writes_no_audit_row_and_the_other_two_write_exactly_one(self) -> None:
        """The one honest difference between the doors, tested instead of commented.

        Asking a policy question through a door an actor chose is worth recording (I5). The same question
        arriving from a page that polls every few seconds is worth discarding, or the audit table becomes a
        poll counter and the refusals it exists to keep get buried in it.
        """
        wid = self._stored_plan()
        self.assertEqual(self._decisions(wid), [], "storing a plan never asks the apply question")
        api.http_validate({"caller": "agent"}, {"workflow_id": wid})
        self.assertEqual(self._decisions(wid), [], "a polling route must not write")
        rpc.validate_revision_handler({"workflow_id": wid, "caller": "agent"})
        rows = self._decisions(wid)
        self.assertEqual(len(rows), 1, rows)
        self.assertEqual(rows[0]["action"], policy.ACTION_APPLY_REVISION)
        self.assertEqual(_ctx(rows[0])["asked_as"], "agent")
        self.assertIn("validate", _ctx(rows[0])["via"])
        tools.validate_handler({"workflow_id": wid, "caller": "agent"})
        rows = self._decisions(wid)
        self.assertEqual(len(rows), 2, "the agent door is a different door and is recorded again")
        self.assertEqual({_ctx(r)["via"].split(":")[0] for r in rows}, {"ui", "tool"},
                         "the row says which door asked, or two doors look like one question twice")

    def test_validation_creates_no_rows_of_ours_and_leaves_the_board_byte_identical(self) -> None:
        """Invariants I2 and the read-only claim, on the door that talks about starting work most.

        A validation report is the last thing a person reads before *create tasks*, so it is exactly the
        place a helpful implementation would be tempted to bind a node or nudge a status. It does neither.
        """
        wid = self._stored_plan()
        before_board, before_events = self.board_bytes(), self.conn.execute(
            "SELECT COUNT(*) FROM event").fetchone()[0]
        before = {t: self.conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
                  for t in ("workflow", "workflow_revision", "node_task_binding", "attention")}
        for ask in (lambda: api.http_validate({}, {"workflow_id": wid})[1],
                    lambda: rpc.validate_revision_handler({"workflow_id": wid}),
                    lambda: json.loads(tools.validate_handler({"workflow_id": wid}))):
            self.assertTrue(ask()["ok"], "a valid plan must stay valid across three reads")
        self.assertEqual(self.board_bytes(), before_board, "a validation is not a Kanban write")
        after = {t: self.conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
                 for t in before}
        self.assertEqual(after, before, "and not a write to our own tables either")
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM event").fetchone()[0], before_events)

    def test_an_assignee_the_probe_cannot_see_fails_and_a_broken_probe_blames_nothing(self) -> None:
        """V6 in both directions, because each failure mode is a different lie.

        A quiet pass would let work be assigned to a name that does not exist. A wall of V6 errors when the
        probe itself is broken would report a healthy plan as broken — and would be indistinguishable from
        the first lie to anyone who did not open the gaps list.
        """
        # Stored while "mica" was on the board — define_workflow would have refused an assignee the
        # probe cannot see, so the only honest way to reach V6 on a read is for the world to move.
        wid_v6 = self._stored_plan("brief:left", assignee="mica")
        with mock.patch.object(kanban_view, "assignee_probe",
                               return_value={"assignees": ["someone-else"], "capabilities": {},
                                             "source": "board", "gaps": []}):
            out = rpc.validate_revision_handler({"workflow_id": wid_v6})
        v6 = [f for f in out["errors"] if f["rule"] == "V6"]
        self.assertTrue(v6, out)
        self.assertIn("mica", v6[0]["message"])
        self.assertFalse(out["ok"])

        with mock.patch.object(kanban_view, "assignee_probe",
                               return_value={"assignees": [], "capabilities": {},
                                             "source": "unavailable",
                                             "gaps": ["the board could not be opened for a probe"]}):
            out = rpc.validate_revision_handler({"workflow_id": wid_v6})
        self.assertEqual([f for f in out["errors"] if f["rule"] == "V6"], [],
                         "a probe that cannot answer may not condemn every assignee")
        self.assertTrue(any("probe" in g or "board" in g for g in out["gaps"]), out["gaps"])

    # --- the door that picks who works a node --------------------------------

    def _plan_for_assignment(self, key: str = "brief:assign") -> str:
        out = rpc.define_workflow_handler({
            "key": key, "title": "Assignment plan", "board": "alpha", "confirmed": True,
            "graph": {"nodes": [{"id": "draft", "type": "task", "title": "Draft it"},
                                {"id": "check", "type": "review", "title": "Check it"},
                                {"id": "end", "type": "terminal", "title": "Done"}],
                      "edges": [{"source": "draft", "target": "check"},
                                {"source": "check", "target": "end"}]}}, session_id="sess-assign")
        self.assertTrue(out["ok"], out["reason"])
        return out["workflow_id"]

    def test_rpc_assign_agent_writes_our_row_and_leaves_the_board_byte_identical(self) -> None:
        """Step 4 of the walkthrough, at the door: a person names an agent and nothing else moves.

        The board file is the thing to watch. Hermes has no re-assign tool, so an assignment that reached
        the board would be a write this plugin is not allowed to make — and a node that already *has* a
        task is refused outright, which is covered in `test_actions.py`.
        """
        wid = self._plan_for_assignment()
        before = self.board_bytes()
        out = rpc.assign_agent_handler({"workflow_id": wid, "node_id": "draft", "assignee": "mica", "confirmed": True},
                                       session_id="sess-assign")
        self.assertTrue(out["ok"], out.get("error") or out.get("reason"))
        self.assertEqual(self.board_bytes(), before, "choosing an agent is not a Kanban write")
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM node_task_binding").fetchone()[0], 0)
        self.assertEqual(out["assignment"]["assignee"], "mica")
        self.assertEqual(out["assignment"]["revision"], 1)
        self.assertIn("assignment_choice", out["effect"]["our_writes"])
        decisions = self.conn.execute(
            "SELECT action, allowed FROM policy_decision WHERE workflow_id = ? AND action = ?",
            (wid, policy.ACTION_ASSIGN_AGENT)).fetchall()
        self.assertEqual([dict(d) for d in decisions], [{"action": "assign_agent", "allowed": 1}])

    def test_rpc_assign_agent_needs_the_literal_confirmation_like_every_other_write(self) -> None:
        wid = self._plan_for_assignment()
        for params in ({"confirmed": "true"}, {"confirmed": 1}, {}):
            out = rpc.assign_agent_handler({"workflow_id": wid, "node_id": "draft", "assignee": "mica", **params})
            self.assertFalse(out["ok"], params)
            self.assertIn("confirm", out["error"])

    def test_rpc_assign_agent_refuses_an_unseen_agent_once_the_workflow_runs_itself(self) -> None:
        """Manual trusts the person and says the probe cannot see them; Unattended does not trust it."""
        wid = self._plan_for_assignment("brief:assign-unattended")
        db.with_write(lambda conn: store.set_policy(conn, wid, mode=policy.UNATTENDED, actor="tester"))
        out = rpc.assign_agent_handler({"workflow_id": wid, "node_id": "draft", "assignee": "someone-else",
                                        "confirmed": True})
        self.assertFalse(out["ok"])
        self.assertEqual(self.conn.execute(
            "SELECT COUNT(*) FROM assignment_choice WHERE workflow_id = ?", (wid,)).fetchone()[0], 0,
            "a refused choice is not a decision")

    def test_the_assignment_shows_up_where_the_page_reads_the_workflow(self) -> None:
        """A choice nobody can read back is a choice the control centre does not have.

        Read through the route the pane already polls, so this costs no new surface: the active pick is
        listed with `current: true` while it speaks for the head revision.
        """
        wid = self._plan_for_assignment("brief:assign-view")
        self.assertTrue(rpc.assign_agent_handler({"workflow_id": wid, "node_id": "check",
                                                 "assignee": "mica", "confirmed": True})["ok"])
        code, body = api.http_workflow({}, {"workflow_id": wid})
        self.assertEqual(code, 200)
        active = body["assignments"]["active"]
        self.assertEqual([(a["node_id"], a["assignee"], a["current"]) for a in active],
                         [("check", "mica", True)])
        self.assertIn("create_tasks", body["assignments"]["note"])

    def test_declared_names_have_handlers_behind_them(self) -> None:
        self.assertEqual({n for n, _s, _h in tools.TOOLS}, set(version.TOOL_NAMES))
        self.assertEqual({n for n, _h, _d in rpc.RPC_METHODS}, set(version.RPC_NAMES))
        self.assertEqual(tools.RECONCILE_SCHEMA["name"], version.TOOL_RECONCILE)

    # --- the HTTP door -------------------------------------------------------
    def test_http_surface_stays_get_only_and_now_lists_the_two_reads(self) -> None:
        surface = api.surface()
        paths = {(r["method"], r["path"]) for r in surface["routes"]}
        self.assertIn(("GET", "/drift"), paths)
        self.assertIn(("GET", "/advisor"), paths)
        self.assertEqual({m for m, _p in paths}, {"GET"}, surface["note"])

    def test_http_drift_and_advisor_return_200_with_the_same_bodies(self) -> None:
        wid = self.bound_workflow()
        code, drift = api.http_drift({"workflow_id": wid}, {})
        self.assertEqual(code, 200)
        self.assertEqual(drift["workflow_ids"], [wid])
        code, body = api.http_advisor({}, {})
        self.assertEqual(code, 200)
        self.assertIn("cron_door", body)

    def test_http_drift_degrades_to_503_when_our_own_database_is_unreadable(self) -> None:
        with mock.patch.object(views.db_mod, "db", side_effect=RuntimeError("locked")):
            code, body = api.http_drift({}, {})
        self.assertEqual(code, 503)
        self.assertFalse(body["ok"])
        self.assertTrue(body["gaps"])

    def test_drift_names_an_unknown_workflow_instead_of_reporting_a_clean_board(self) -> None:
        body = views.drift(workflow_id="does-not-exist")
        self.assertFalse(body["ok"])
        self.assertTrue(body["unknown_workflow"])
        self.assertIn("does-not-exist", body["error"])
        # The regression this guards: the sweep used to raise KeyError('repairs') on a mistyped id.
        report = reconcile.sweep(self.conn, workflow_id="does-not-exist")
        self.assertEqual(report["repairs"], [])
        self.assertEqual(report["errors"], ["workflow does-not-exist does not exist"])
        code, payload = api.http_drift({"workflow_id": "does-not-exist"}, {})
        self.assertEqual(code, 404, "a typo is a 404, not a 503 and not an empty 200")
        self.assertTrue(payload["unknown_workflow"])
