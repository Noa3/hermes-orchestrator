"""The Needs Attention read model (ARCHITECTURE.md § 12), tested against two real board files.

The point of this view is not "list rows from our table" — it is the two claims it makes next to each
row, and both only hold if the code actually reads:

  * the Kanban task the item names still exists, **on the board that workflow pins** (two boards here on
    purpose: reading the wrong one would report a live task as missing), and
  * whether a reply can be routed at all, decided by the ``session_id`` column the host owns.

So the fixture is two SQLite files with the real column names, opened through the reader's own
``board_path``, and the assertions are about what a reply box may promise.
"""

from __future__ import annotations

import json
import os
import shutil
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from _support import ActionCase, actions, db, kanban_view, reconcile, store, views

DDL = """
CREATE TABLE tasks (
    id TEXT PRIMARY KEY, title TEXT, assignee TEXT, status TEXT, priority INTEGER,
    created_by TEXT, created_at TEXT, started_at TEXT, completed_at TEXT,
    workspace_kind TEXT, branch_name TEXT, consecutive_failures INTEGER,
    claim_expires INTEGER, worker_pid INTEGER, session_id TEXT
);
"""


def _write_board(path: Path, rows) -> None:
    conn = sqlite3.connect(path)
    conn.executescript(DDL)
    conn.executemany(
        "INSERT INTO tasks (id, title, assignee, status, created_at, session_id)"
        " VALUES (?, ?, ?, ?, ?, ?)", rows)
    conn.commit()
    conn.close()


class AttentionView(unittest.TestCase):
    def setUp(self) -> None:
        self._data = tempfile.mkdtemp(prefix="hermes-orchestrator-attention-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data
        self.boards = Path(self._data) / "boards"
        self.boards.mkdir()
        _write_board(self.boards / "alpha.db",
                     [("t-1", "Alpha task", "mica", "blocked", "2026-12-01T10:00:00+00:00", "sess-1")])
        # beta's task has no session: the host never bound a worker to it.
        _write_board(self.boards / "beta.db",
                     [("t-2", "Beta task", "runa", "running", "2026-12-02T10:00:00+00:00", None)])

        def fake_path(board: str | None = None) -> Path:
            slug = str(board or "alpha")
            path = self.boards / f"{slug}.db"
            if not path.exists():
                raise kanban_view.BoardUnavailable(f"no board {slug!r} in this test")
            return path

        patcher = mock.patch.object(kanban_view, "board_path", side_effect=fake_path)
        patcher.start()
        self.addCleanup(patcher.stop)

        # Fixture writes are committed: an open write transaction on this connection would block the
        # read the view itself performs (BEGIN IMMEDIATE under db.with_write).
        self.conn = db.connect(create=True)
        self.addCleanup(self.conn.close)
        self.alpha = store.ensure_workflow(self.conn, key="wf-alpha", title="Alpha flow",
                                           board="alpha")
        self.beta = store.ensure_workflow(self.conn, key="wf-beta", title="Beta flow", board="beta")
        self.conn.commit()

    def tearDown(self) -> None:
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data, ignore_errors=True)

    def raise_item(self, *, workflow, task, node="n1", cause="blocked:no_worker") -> int:
        item_id, _created = actions.open_attention(
            self.conn, workflow_id=workflow["id"], node_id=node, kanban_task_id=task,
            cause_class=cause, problem="the task sits blocked", observed_cause="status=blocked",
            tried=["read the log"], options=["reply", "dismiss"], recommendation="reply")
        self.conn.commit()
        return item_id

    # --- the live read per item ------------------------------------------------
    def test_each_item_carries_a_fresh_read_from_its_own_board(self) -> None:
        self.raise_item(workflow=self.alpha, task="t-1")
        self.raise_item(workflow=self.beta, task="t-2")
        payload = views.attention()
        self.assertTrue(payload["ok"], payload)
        by_task = {i["kanban_task_id"]: i for i in payload["items"]}
        self.assertEqual({"t-1", "t-2"}, set(by_task))
        # Reading the wrong board would say "missing"; these titles prove the per-board read happened.
        self.assertEqual("Alpha task", by_task["t-1"]["task_now"]["title"])
        self.assertEqual("Beta task", by_task["t-2"]["task_now"]["title"])
        self.assertFalse(any(i["task_missing"] for i in payload["items"]))

    def test_replyable_follows_the_session_column_and_nothing_else(self) -> None:
        self.raise_item(workflow=self.alpha, task="t-1")
        self.raise_item(workflow=self.beta, task="t-2")
        by_task = {i["kanban_task_id"]: i for i in views.attention()["items"]}
        self.assertTrue(by_task["t-1"]["replyable"], "a task with a session can be answered")
        self.assertFalse(by_task["t-2"]["replyable"],
                         "no session means the reply has no route; the pane must not offer one")
        self.assertIn("kanban_comment", by_task["t-2"]["routing_note"])

    def test_a_vanished_task_is_reported_as_unanswerable(self) -> None:
        self.raise_item(workflow=self.alpha, task="t-gone")
        item = views.attention()["items"][0]
        self.assertTrue(item["task_missing"])
        self.assertFalse(item["replyable"])
        self.assertIsNone(item["task_now"])
        self.assertIn("nowhere", item["routing_note"])

    def test_the_reply_door_is_named_on_every_item(self) -> None:
        self.raise_item(workflow=self.alpha, task="t-1")
        item = views.attention()["items"][0]
        self.assertEqual(["plugin.hermes-orchestrator.attention_reply",
                          "orchestrator_reply_attention"], item["reply_door"])

    # --- selection -------------------------------------------------------------
    def test_state_filter_and_honest_fallback(self) -> None:
        first = self.raise_item(workflow=self.alpha, task="t-1")
        self.raise_item(workflow=self.alpha, task="t-1", cause="blocked:other")
        self.conn.execute("UPDATE attention SET state = 'resolved' WHERE id = ?", (first,))
        self.conn.commit()

        open_items = views.attention()
        self.assertEqual(1, len(open_items["items"]))
        resolved = views.attention(state="resolved")
        self.assertEqual([first], [i["id"] for i in resolved["items"]])
        self.assertEqual(2, views.attention(state="all")["items"].__len__())

        bogus = views.attention(state="wat")
        self.assertEqual("open", bogus["state"])
        self.assertTrue(any("not one of" in g for g in bogus["gaps"]),
                        f"a bad filter must be admitted, not ignored: {bogus['gaps']}")

    def test_workflow_filter_and_totals(self) -> None:
        self.raise_item(workflow=self.alpha, task="t-1")
        self.raise_item(workflow=self.beta, task="t-2")
        only_beta = views.attention(workflow_id=self.beta["id"])
        self.assertEqual([self.beta["id"]], [i["workflow_id"] for i in only_beta["items"]])
        self.assertEqual("Beta flow", only_beta["items"][0]["workflow_title"])
        self.assertEqual(2, only_beta["totals"]["open"])
        self.assertEqual(2, only_beta["totals"]["workflows_with_open_items"])

    def test_limit_is_clamped_rather_than_crashing(self) -> None:
        for i in range(3):
            self.raise_item(workflow=self.alpha, task="t-1", cause=f"blocked:{i}")
        self.assertEqual(1, len(views.attention(limit=1)["items"]))
        self.assertEqual(1, len(views.attention(limit=-9)["items"]))
        self.assertEqual(3, len(views.attention(limit=10_000)["items"]))

    # --- honesty ---------------------------------------------------------------
    def test_the_view_states_what_pause_actually_means(self) -> None:
        self.assertIn("second scheduler", views.attention()["controls"]["paused_means"])

    def test_payload_is_json_and_admits_that_this_is_a_read(self) -> None:
        self.raise_item(workflow=self.alpha, task="t-1")
        payload = views.attention()
        json.dumps(payload)
        self.assertTrue(any("not a subscription" in g for g in payload["gaps"]),
                        f"the payload must not imply a live subscription: {payload['gaps']}")
        self.assertEqual("observed", payload["honesty"]["confidence"])

    def test_status_reports_attention_counts(self) -> None:
        self.raise_item(workflow=self.alpha, task="t-1")
        status = views.status()
        alpha = next(w for w in status["workflows"] if w["workflow_id"] == self.alpha["id"])
        self.assertEqual(1, alpha["attention"]["open"])
        self.assertEqual(0, alpha["attention"]["resolved"])
        self.assertEqual(1, status["attention_totals"]["open"])

    # --- progress: where the work got to, separate from the control state --------
    def _project(self, workflow, node, state, *, task="t-1", seen_at="2026-12-14T09:00:00+00:00"):
        """Write the projection row a sweep would have written, using the Reconciler's own writer."""
        def write(conn):
            reconcile._upsert_projection(conn, workflow_id=workflow["id"], node_id=node,
                                        kanban_task_id=task, kanban_status="done" if state == "done" else "ready",
                                        lease_state=None, derived_state=state, basis="test fixture",
                                        seen_at=seen_at)
        db.with_write(write)

    def _progress_of(self, workflow):
        one = views.status(workflow_id=workflow["id"])
        return one["workflows"][0]

    def test_progress_says_how_far_the_work_got_without_touching_the_control_state(self) -> None:
        self._project(self.alpha, "n1", "done")
        self._project(self.alpha, "n2", "ready")
        row = self._progress_of(self.alpha)
        self.assertEqual({"done": 1, "ready": 1}, row["progress"]["states"])
        self.assertEqual(1, row["progress"]["done"])
        self.assertFalse(row["progress"]["all_done"], "one card open is not a finished workflow")
        self.assertIn("last sweep", row["progress"]["basis"])
        self.assertIn("status", row)

    def test_a_workflow_reads_as_finished_only_when_every_projection_says_done(self) -> None:
        self._project(self.alpha, "n1", "done", task="t-1", seen_at="2026-12-14T09:00:00+00:00")
        self._project(self.alpha, "n2", "done", task="t-2", seen_at="2026-12-14T09:05:00+00:00")
        row = self._progress_of(self.alpha)
        self.assertEqual(2, row["progress"]["projected_nodes"])
        self.assertTrue(row["progress"]["all_done"])
        self.assertEqual("2026-12-14T09:05:00+00:00", row["progress"]["seen_at"],
                         "the freshest read, so a person can tell how old the claim is")
        # REQUIREMENTS.md A16: nothing in this product sets `completed`. When a door does, this
        # assertion is the one that has to change deliberately rather than by accident.
        self.assertNotEqual("completed", row["status"],
                            "progress is derived; the status column still has no writer for completion")

    def test_nothing_projected_is_not_the_same_as_finished(self) -> None:
        """A workflow whose cards have never been read must never greet you as done."""
        row = self._progress_of(self.alpha)
        self.assertEqual(0, row["progress"]["projected_nodes"])
        self.assertFalse(row["progress"]["all_done"])
        self.assertIsNone(row["progress"]["seen_at"])

    # --- verification: the end-of-run pointer, and what it must not contain --------
    def _bind(self, workflow, node, task) -> None:
        def write(conn):
            conn.execute("INSERT OR REPLACE INTO node_task_binding (workflow_id, node_id,"
                         " kanban_task_id, board, op_id, bound_at) VALUES (?, ?, ?, ?, 'v', 'now')",
                         (workflow["id"], node, task, workflow["board"]))
        db.with_write(write)

    def _amend_board(self, slug, sql, params) -> None:
        conn = sqlite3.connect(self.boards / f"{slug}.db")
        conn.execute(sql, params)
        conn.commit()
        conn.close()

    def test_verification_points_at_the_branch_the_host_recorded(self) -> None:
        self._bind(self.alpha, "n1", "t-1")
        # Epoch seconds, the unit the host's own `tasks` table uses for these columns.
        self._amend_board("alpha", "UPDATE tasks SET status='done', workspace_kind='git',"
                          " branch_name='feat/a', completed_at=? WHERE id='t-1'",
                         (1797238783,))

        detail = views.workflow_detail(self.alpha["id"])
        item = detail["verification"]["items"][0]
        self.assertEqual("done", item["board_status"], "read live from the board, not from our projection")
        self.assertEqual("feat/a", item["branch_name"])
        self.assertEqual("mica", item["assignee"])
        self.assertIn("feat/a", item["where_to_check"])
        # The raw value keeps the column's own type: INTEGER on a real board, TEXT in this fixture.
        self.assertEqual("1797238783", str(item["completed_at_raw"]), "the board's value, untouched")
        self.assertTrue(str(item["completed_at"]).startswith("2026-12-14T"),
                        f"epoch seconds rendered as a time a person can read: {item['completed_at']}")
        self.assertIn("does not read result", item["where_to_check"])
        self.assertEqual([], detail["verification"]["missing_tasks"])

    def test_verification_says_when_the_card_first_started(self) -> None:
        """Hermes sets tasks.started_at at the first claim and keeps it (kanban_db.py COALESCE): with
        completed_at it is how long the step took, retries included -- from the board, not our hooks."""
        self._bind(self.alpha, "n1", "t-1")
        self._amend_board("alpha", "UPDATE tasks SET status='done', started_at=?, completed_at=? WHERE id='t-1'",
                          (1797238543, 1797238783))
        item = views.workflow_detail(self.alpha["id"])["verification"]["items"][0]
        self.assertEqual("1797238543", str(item["started_at_raw"]))
        self.assertTrue(str(item["started_at"]).startswith("2026-12-14T"), item["started_at"])

    def test_verification_quotes_nothing_the_worker_wrote(self) -> None:
        """The end-of-run view must not become a way to read another profile's output."""
        self._bind(self.alpha, "n1", "t-1")
        canary = "SECRET-worker-output-do-not-read"
        conn = sqlite3.connect(self.boards / "alpha.db")
        conn.execute("ALTER TABLE tasks ADD COLUMN result TEXT")
        conn.execute("ALTER TABLE tasks ADD COLUMN body TEXT")
        conn.execute("ALTER TABLE tasks ADD COLUMN workspace_path TEXT")
        conn.execute("UPDATE tasks SET result=?, body=?, workspace_path=?, workspace_kind='scratch'"
                     " WHERE id='t-1'",
                     (canary, canary, "/home/someone/private/repo"))
        conn.commit()
        conn.close()

        detail = views.workflow_detail(self.alpha["id"])
        blob = json.dumps(detail)
        self.assertNotIn(canary, blob, "result and body stay on the board")
        self.assertNotIn("/home/someone/private", blob, "workspace_path is never read either")
        for column in ("result", "body", "workspace_path"):
            self.assertIn(column, detail["verification"]["columns_never_read"])
        # The host's own default for an unprovisioned card, seen live: `workspace_kind='scratch'`.
        self.assertIn("scratch workspace", detail["verification"]["items"][0]["where_to_check"],
                      "no branch to review is a different answer from an unreadable one")
        self.assertIsNone(detail["verification"]["items"][0]["completed_at"])
        self.assertIsNone(detail["verification"]["items"][0]["completed_at_raw"])

    def test_verification_is_honest_before_anything_is_bound(self) -> None:
        detail = views.workflow_detail(self.beta["id"])
        self.assertEqual([], detail["verification"]["items"])
        self.assertIn("columns named in columns_read", detail["verification"]["basis"])

    def test_missing_table_is_a_gap_not_a_fabricated_empty_list(self) -> None:
        """The suite always migrates; production may not have gotten there yet."""
        def boom(*_a, **_kw):
            raise sqlite3.OperationalError("no such table: attention")

        with mock.patch.object(db, "db", side_effect=boom):
            payload = views.attention()
        self.assertFalse(payload["ok"])
        self.assertTrue(payload.get("gaps"), payload)


class EveryNewItemIsLogged(ActionCase):
    """A new Needs Attention item leaves one event, whoever raised it — so the page (which follows the event cursor)
    and the log show it without waiting for a board poll. A repeat of an open item logs nothing."""

    def test_one_event_per_new_item_none_for_a_repeat(self) -> None:
        wid = self.make_workflow()

        def raise_item(conn):
            return actions.open_attention(conn, workflow_id=wid, node_id="n1", kanban_task_id=None,
                                          cause_class="needs_input", problem="Which port?", observed_cause="worker asked")
        first, opened = db.with_write(raise_item)
        again, reopened = db.with_write(raise_item)
        self.assertEqual((first, opened, reopened), (again, True, False))
        rows = self.events_of("orchestrator.attention.opened")
        self.assertEqual(len(rows), 1)
        self.assertEqual((rows[0]["workflow_id"], rows[0]["node_id"]), (wid, "n1"))
        self.assertIn('"attention_id":' + str(first), rows[0]["payload"].replace(" ", ""))


if __name__ == "__main__":
    unittest.main()
