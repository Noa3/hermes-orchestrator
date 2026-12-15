"""What a node's worker is doing right now, read from the board alone — no gateway call, no content.

Per bound card the read adds its LATEST run (the highest task_runs.id of the card): status, attempt number, start,
last heartbeat, end, outcome, the profile that runs it, and — when the run reached its owner — the worker's
session id from the run's `owner_admitted` receipt (gateway/session_kanban.py:141-144; the host reads the same
receipt in hermes_cli/kanban_owner_recovery.py:8-23). That is enough for "running for 3 min · heartbeat 20 s ago ·
attempt 2" and an "Open session" button. Never read: the receipt's state.db path, pid and birth, and the run's
summary, error and metadata — those are paths, processes and content.

The board here is built from Hermes' own schema (`hermes_cli.kanban_db.SCHEMA_SQL`, read from the installed
checkout), so a renamed column fails this test instead of the live pane.
"""
from __future__ import annotations

import json
import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import mock

from _support import api, db, kanban_view, store

def _host_schema() -> str | None:
    """``hermes_cli.kanban_db.SCHEMA_SQL`` read as a literal from the Hermes checkout this machine runs (the
    default desktop/e2e uses too; ``HERMES_AGENT_ROOT`` overrides it). Parsed, not imported: the module pulls in
    half of Hermes, and the test suite stands in a stub for ``hermes_cli``."""
    import ast
    import os
    root = os.environ.get("HERMES_AGENT_ROOT") or str(Path.home() / ".hermes" / "hermes-agent")
    source = Path(root, "hermes_cli", "kanban_db.py")
    if not source.is_file():
        return None
    for node in ast.parse(source.read_text(encoding="utf-8-sig")).body:
        if (isinstance(node, ast.Assign) and any(getattr(t, "id", None) == "SCHEMA_SQL" for t in node.targets)
                and isinstance(node.value, ast.Constant) and isinstance(node.value.value, str)):
            return node.value.value
    return None


HOST_SCHEMA = _host_schema()


@unittest.skipIf(HOST_SCHEMA is None, "needs a Hermes checkout for the board's real schema")
class CurrentRun(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.path = Path(self._tmp.name) / "kanban.db"
        conn = sqlite3.connect(self.path)
        conn.executescript(HOST_SCHEMA)
        now = 1_800_000_000
        # As Hermes keeps them: `tasks.current_run_id` points at a run only WHILE it runs — `_end_run` sets it
        # back to NULL (hermes_cli/kanban_db.py:1846), so a finished card has none; seen in the real app.
        # t_run: second attempt running, admitted by its owner. t_wait: running, not admitted yet.
        # t_new: never claimed. t_done: one finished run. t_retry: back to ready after a crashed attempt.
        conn.executemany("INSERT INTO tasks (id, title, status, assignee, created_at, current_run_id) VALUES (?,?,?,?,?,?)", [
            ("t_run", "Run", "running", "code", now, 2), ("t_wait", "Wait", "running", "mica", now, 3),
            ("t_new", "New", "ready", "code", now, None), ("t_done", "Done", "done", "code", now, None),
            ("t_retry", "Retry", "ready", "code", now, None)])
        conn.executemany(
            "INSERT INTO task_runs (id, task_id, profile, status, started_at, last_heartbeat_at, ended_at, outcome,"
            " worker_pid, summary, error, metadata) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [
                (1, "t_run", "code", "crashed", now - 900, now - 800, now - 790, "crashed", 11, "s", "boom", "{}"),
                (2, "t_run", "code", "running", now - 180, now - 20, None, None, 12, "secret summary", None, "{}"),
                (3, "t_wait", "mica", "running", now - 5, None, None, None, 13, None, None, None),
                (4, "t_done", "code", "done", now - 600, now - 300, now - 290, "completed", 14, "done it", None, None),
                (5, "t_retry", "code", "crashed", now - 400, now - 350, now - 120, "crashed", 15, None, "oom", None)])
        receipt = {"db": "/home/someone/.hermes/profiles/code/state.db", "session_id": "local-abc123",
                   "request_id": "rq_1", "pid": 4242, "birth": 99}
        conn.executemany("INSERT INTO task_events (task_id, run_id, kind, payload, created_at) VALUES (?,?,?,?,?)", [
            ("t_run", 1, "owner_admitted", json.dumps({**receipt, "session_id": "local-old"}), now - 899),
            ("t_run", 2, "owner_admitted", json.dumps(receipt), now - 179),
            ("t_done", 4, "owner_admitted", json.dumps({**receipt, "session_id": "local-done"}), now - 599)])
        conn.commit()
        conn.close()
        patcher = mock.patch.object(kanban_view, "board_path", return_value=self.path)
        patcher.start()
        self.addCleanup(patcher.stop)

    def snapshot(self) -> dict:
        return kanban_view.tasks_snapshot(["t_run", "t_wait", "t_new", "t_done", "t_retry"])["tasks"]

    def test_the_current_run_and_its_worker_session(self) -> None:
        run = self.snapshot()["t_run"]["run"]
        self.assertEqual(run["status"], "running")
        self.assertEqual(run["attempt"], 2)
        self.assertEqual(run["profile"], "code")
        self.assertEqual(run["session_id"], "local-abc123", "the CURRENT run's receipt, not an older attempt's")
        self.assertEqual(run["started_at"], 1_800_000_000 - 180)
        self.assertEqual(run["last_heartbeat_at"], 1_800_000_000 - 20)
        self.assertIsNone(run["ended_at"])

    def test_a_run_its_owner_has_not_admitted_yet_has_no_session(self) -> None:
        run = self.snapshot()["t_wait"]["run"]
        self.assertEqual(run["status"], "running")
        self.assertIsNone(run["session_id"])
        self.assertEqual(run["attempt"], 1)

    def test_a_card_never_claimed_has_no_run(self) -> None:
        self.assertIsNone(self.snapshot()["t_new"]["run"])

    def test_a_finished_run_keeps_its_session_and_outcome(self) -> None:
        run = self.snapshot()["t_done"]["run"]
        self.assertEqual((run["status"], run["outcome"], run["session_id"]), ("done", "completed", "local-done"))

    def test_a_card_back_in_ready_shows_how_its_last_attempt_ended(self) -> None:
        run = self.snapshot()["t_retry"]["run"]
        self.assertEqual((run["status"], run["outcome"], run["attempt"]), ("crashed", "crashed", 1))
        self.assertIsNone(run["session_id"], "a run its owner never admitted has no session")

    def test_no_path_process_or_content_leaves_the_read(self) -> None:
        text = json.dumps(self.snapshot())
        for secret in ("state.db", "4242", "secret summary", "boom", "done it", "oom", "rq_1", "\"birth\"", "\"pid\""):
            self.assertNotIn(secret, text)

    # --- every attempt, for the replay (REQUIREMENTS 39.2): what the board recorded, not our hooks -------------
    def test_every_attempt_of_a_card_in_order_with_no_content(self) -> None:
        runs, gaps = kanban_view.card_runs(None, ["t_run", "t_retry", "t_done", "t_new"])
        self.assertEqual(gaps, [])
        self.assertEqual([(r["attempt"], r["status"], r["outcome"]) for r in runs["t_run"]],
                         [(1, "crashed", "crashed"), (2, "running", None)])
        self.assertEqual(runs["t_run"][0]["started_at"], 1_800_000_000 - 900)
        self.assertEqual(runs["t_run"][0]["ended_at"], 1_800_000_000 - 790)
        self.assertEqual([r["outcome"] for r in runs["t_done"]], ["completed"])
        self.assertNotIn("t_new", runs, "a card never claimed has no attempt")
        text = json.dumps(runs)
        for secret in ("secret summary", "boom", "done it", "oom", "4242", "\"worker_pid\"", "metadata", "local-"):
            self.assertNotIn(secret, text)

    def test_a_board_without_runs_says_so_instead_of_inventing_attempts(self) -> None:
        conn = sqlite3.connect(self.path)
        conn.executescript("DROP TABLE task_runs;")
        conn.commit()
        conn.close()
        runs, gaps = kanban_view.card_runs(None, ["t_run"])
        self.assertEqual(runs, {})
        self.assertTrue(gaps and "task_runs" in gaps[0], gaps)

    def test_the_route_maps_attempts_to_the_plan_nodes(self) -> None:
        data = TemporaryDirectory()
        self.addCleanup(data.cleanup)
        with mock.patch.dict("os.environ", {"HERMES_ORCHESTRATOR_DATA": data.name}):
            conn = db.connect(create=True)
            try:
                wf = store.ensure_workflow(conn, key="wf-runs", title="Runs", board="default")
                conn.commit()
            finally:
                conn.close()
            def bind(c):
                for node, task in (("write", "t_run"), ("check", "t_done"), ("later", "t_new")):
                    c.execute("INSERT INTO node_task_binding (workflow_id, node_id, kanban_task_id, board, op_id, bound_at)"
                              " VALUES (?, ?, ?, 'default', 'v', 'now')", (wf["id"], node, task))
            db.with_write(bind)
            route, path, query = api.resolve_get(f"/workflows/{wf['id']}/runs")
            status, body = route["handler"](query, path)
            self.assertEqual(status, 200, body)
            seen = [(r["node_id"], r["attempt"], r["outcome"]) for r in body["runs"]]
            self.assertEqual(seen, [("write", 1, "crashed"), ("check", 1, "completed"), ("write", 2, None)],
                             "every attempt, ordered by when it started")
            first = body["runs"][0]
            self.assertTrue(first["started_at"].startswith("2027-01-15T"), first["started_at"])
            self.assertEqual(first["started_at_raw"], 1_800_000_000 - 900)
            route, path, query = api.resolve_get("/workflows/wf_nope/runs")
            self.assertEqual(route["handler"](query, path)[0], 404)

    def test_a_board_without_runs_still_reads_its_cards(self) -> None:
        conn = sqlite3.connect(self.path)
        conn.executescript("DROP TABLE task_runs; DROP TABLE task_events;")
        conn.commit()
        conn.close()
        out = kanban_view.tasks_snapshot(["t_run"])
        self.assertEqual(out["tasks"]["t_run"]["status"], "running")
        self.assertIsNone(out["tasks"]["t_run"]["run"])
        self.assertTrue(any("run" in gap for gap in out["run_gaps"]), out["run_gaps"])
        # An older board is not an unreadable board: the card gaps (what reconcile reads as "board down") stay clean.
        self.assertFalse(any("run" in gap for gap in out["gaps"]), out["gaps"])


if __name__ == "__main__":
    unittest.main()
