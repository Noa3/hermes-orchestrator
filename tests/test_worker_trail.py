"""The worker trail reads tool names, and only tool names, from a real Hermes session store, read-only."""

from __future__ import annotations

import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from _support import worker_trail

try:  # The host's own DDL, so the fixture is the real table, not our idea of it.
    from persistence.sqlite._schema_ddl import SCHEMA_SQL  # type: ignore[import-not-found]
except Exception:  # pragma: no cover - depends on the interpreter running the suite
    SCHEMA_SQL = None


def _store(path: Path, session: str) -> None:
    conn = sqlite3.connect(path)
    if SCHEMA_SQL:
        conn.executescript(SCHEMA_SQL)
    else:
        conn.executescript("CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL,"
                           " role TEXT NOT NULL, content TEXT, tool_call_id TEXT, tool_calls TEXT, tool_name TEXT,"
                           " timestamp REAL NOT NULL)")
    conn.execute("PRAGMA foreign_keys = OFF")
    if SCHEMA_SQL:
        cols = {row[1] for row in conn.execute("PRAGMA table_info(sessions)")}
        values = {"id": session, "source": "kanban", "started_at": 1.0}
        picked = [c for c in values if c in cols]
        conn.execute(f"INSERT INTO sessions ({', '.join(picked)}) VALUES ({', '.join('?' * len(picked))})",
                     [values[c] for c in picked])

    def call(i: str, name: str, args: str) -> dict:
        return {"id": i, "type": "function", "function": {"name": name, "arguments": args}}

    rows = [
        ("assistant", "Let me read the plan", None, json.dumps([call("c1", "read_file", '{"path": "/secret/plan.md"}')]), None),
        ("tool", "SECRET FILE BODY", "c1", None, "read_file"),
        ("assistant", None, None, json.dumps([call("c2", "search_files", '{"pattern": "secret"}'),
                                              call("c3", "terminal", '{"command": "make secret-target"}')]), None),
        ("tool", "SECRET SEARCH HITS", "c2", None, "search_files"),
        ("assistant", "other session", None, json.dumps([call("x9", "delete_everything", "{}")]), None),
    ]
    for index, (role, content, call_id, calls, tool) in enumerate(rows):
        conn.execute("INSERT INTO messages (session_id, role, content, tool_call_id, tool_calls, tool_name, timestamp)"
                     " VALUES (?, ?, ?, ?, ?, ?, ?)",
                     ("other" if content == "other session" else session, role, content, call_id, calls, tool,
                      10.0 + index))
    conn.commit()
    conn.close()


class SessionTrailTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.db = Path(self.tmp.name) / "state.db"
        _store(self.db, "s-1")

    def test_names_in_order_the_unanswered_call_is_running_and_no_content_comes_back(self) -> None:
        trail = worker_trail.session_trail(self.db, "s-1")
        self.assertEqual([{k: s[k] for k in ("name", "running")} for s in trail["steps"]],
                         [{"name": "read_file", "running": False},
                          {"name": "search_files", "running": False},
                          {"name": "terminal", "running": True}])
        # When each happened (1.0.0 R5, the inspector's live activity): a finished call at its result, the running
        # one at its request — the session store's own epoch seconds, written as ISO time.
        self.assertEqual([s["at"] for s in trail["steps"]],
                         ["1970-01-01T00:00:11+00:00", "1970-01-01T00:00:13+00:00", "1970-01-01T00:00:12+00:00"])
        self.assertEqual(trail["gaps"], [])
        text = json.dumps(trail)
        for secret in ("secret", "SECRET", "plan.md", "make", "Let me"):
            self.assertNotIn(secret, text)

    def test_another_session_in_the_same_store_is_not_read(self) -> None:
        self.assertNotIn("delete_everything", json.dumps(worker_trail.session_trail(self.db, "s-1")))
        self.assertEqual(worker_trail.session_trail(self.db, "nobody")["steps"], [])

    def test_the_store_is_opened_read_only_and_left_unchanged(self) -> None:
        before = self.db.read_bytes()
        worker_trail.session_trail(self.db, "s-1")
        self.assertEqual(self.db.read_bytes(), before)
        conn = worker_trail._open_ro(self.db)
        try:
            with self.assertRaises(sqlite3.OperationalError):
                conn.execute("DELETE FROM messages")
        finally:
            conn.close()  # Windows cannot delete the scratch folder while a handle is open

    def test_a_missing_store_is_a_gap_not_an_error(self) -> None:
        trail = worker_trail.session_trail(Path(self.tmp.name) / "nope.db", "s-1")
        self.assertEqual(trail["steps"], [])
        self.assertTrue(trail["gaps"])


class WorkerTrailTest(unittest.TestCase):
    """Which session and profile is the board's business: the caller only names the card."""

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.home = Path(self.tmp.name) / "profiles" / "runa"
        self.home.mkdir(parents=True)
        _store(self.home / "state.db", "s-1")

    def _with_run(self, run: dict | None):
        runs = {} if run is None else {"t_1": run}
        return mock.patch.object(worker_trail.kanban_view, "_current_runs", return_value=(runs, []))

    def test_a_running_attempt_shows_its_workers_tools(self) -> None:
        with self._with_run({"status": "running", "profile": "runa", "session_id": "s-1"}), \
                mock.patch.object(worker_trail, "_profile_home", return_value=self.home):
            out = worker_trail.worker_trail("t_1", board="default")
        self.assertTrue(out["running"])
        self.assertEqual([s["name"] for s in out["steps"]], ["read_file", "search_files", "terminal"])

    def test_a_finished_attempt_is_not_read_at_all(self) -> None:
        with self._with_run({"status": "done", "profile": "runa", "session_id": "s-1"}), \
                mock.patch.object(worker_trail, "_profile_home") as home:
            out = worker_trail.worker_trail("t_1")
        home.assert_not_called()
        self.assertEqual(out["steps"], [])
        self.assertFalse(out["running"])

    def test_no_session_on_the_board_yet_is_said(self) -> None:
        with self._with_run({"status": "running", "profile": "runa", "session_id": None}):
            out = worker_trail.worker_trail("t_1")
        self.assertTrue(out["running"])
        self.assertIn("does not name", " ".join(out["gaps"]))

    def test_a_profile_name_hermes_refuses_is_a_gap(self) -> None:
        with self._with_run({"status": "running", "profile": "../etc", "session_id": "s-1"}), \
                mock.patch.object(worker_trail, "_profile_home", side_effect=ValueError("invalid profile name")):
            out = worker_trail.worker_trail("t_1")
        self.assertEqual(out["steps"], [])
        self.assertIn("not resolvable", " ".join(out["gaps"]))



class WorkerTrailsTest(unittest.TestCase):
    """The studio asks once for every running card: one board read, one store read per running attempt."""

    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.home = Path(self.tmp.name) / "runa"
        self.home.mkdir()
        _store(self.home / "state.db", "s-1")

    def test_only_running_attempts_are_read_and_every_asked_card_answers(self) -> None:
        runs = {"t_1": {"status": "running", "profile": "runa", "session_id": "s-1"},
                "t_2": {"status": "done", "profile": "runa", "session_id": "s-1"}}
        with mock.patch.object(worker_trail.kanban_view, "_current_runs", return_value=(runs, [])) as board, \
                mock.patch.object(worker_trail, "_profile_home", return_value=self.home) as home:
            out = worker_trail.worker_trails(["t_1", "t_2", "t_3"], board="default")
        board.assert_called_once_with("default", ["t_1", "t_2", "t_3"])
        home.assert_called_once_with("runa")
        self.assertEqual(sorted(out["trails"]), ["t_1", "t_2", "t_3"])
        self.assertEqual([s["name"] for s in out["trails"]["t_1"]["steps"]], ["read_file", "search_files", "terminal"])
        self.assertEqual(out["trails"]["t_2"]["steps"], [])
        self.assertFalse(out["trails"]["t_3"]["running"])

    def test_the_batch_is_bounded(self) -> None:
        with mock.patch.object(worker_trail.kanban_view, "_current_runs", return_value=({}, [])) as board:
            out = worker_trail.worker_trails([f"t_{i}" for i in range(50)])
        self.assertEqual(len(board.call_args.args[1]), worker_trail.MAX_BATCH)
        self.assertIn("only the first", " ".join(out["gaps"]))


if __name__ == "__main__":
    unittest.main()
