"""The Advisor (§ 5 C9, § 9, § 10, § 11, § 12), tested against a real board file and our own log.

The point of this matrix is not "the detectors fire". It is the four promises that make an advisor
safe to leave running:

  * **It observes before it concludes.** A blocker is first *noted*, and only a later sweep that can
    measure the window raises an item — the spec refuses to invent a timestamp we do not own.
  * **It never writes to Kanban.** Every test that applies asserts the board file is byte-identical
    afterwards; the only rows that appear are ours.
  * **Recovery is bounded arithmetic.** A node that never declared retries gets no self-healing, one
    recovery per node per cause, a global budget, and then a hard stop that keeps the item open.
  * **The advisor cannot install its own clock.** Scheduling is the user's decision, and when the
    host's cron door is absent the honest answer is a named fallback, not a hidden loop.

Board rows are written into a SQLite file with the host's real column names and reached through
``kanban_view.board_path``. The advisor module never touches that path; only the Reconciler it calls
does, and only to read.
"""

from __future__ import annotations

import json
import os
import shutil
import sqlite3
import tempfile
import time
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

from _support import advisor, db, events, kanban_view, model, policy, reconcile, store
from _support import graph as make_graph

DDL = """
CREATE TABLE tasks (
    id TEXT PRIMARY KEY, title TEXT, assignee TEXT, status TEXT, priority INTEGER,
    created_by TEXT, created_at TEXT, started_at TEXT, completed_at TEXT,
    workspace_kind TEXT, branch_name TEXT, consecutive_failures INTEGER,
    claim_expires INTEGER, worker_pid INTEGER, session_id TEXT, body TEXT,
    -- the host's own vocabulary for *which kind* of stopped this is, and how many times it has been
    -- unblocked and re-blocked (hermes_cli/kanban_db.py:112-116). Absent on an older board file, and
    -- kanban_view._readable_columns tolerates that; a test below covers the shape without them.
    block_kind TEXT, block_recurrences INTEGER
);
CREATE TABLE task_links (
    parent_id TEXT NOT NULL, child_id TEXT NOT NULL, PRIMARY KEY (parent_id, child_id)
);
"""

#: Sweep clock. Ages in these tests are computed against this instant, never against the real one.
T0 = datetime(2026, 12, 1, 12, 0, 0, tzinfo=timezone.utc)
T0_ISO = T0.isoformat()
EARLIER_ISO = (T0 - timedelta(hours=2)).isoformat()
LEASE_EXPIRED_AT = 1_700_000_000          # comfortably in the past, whatever the wall clock says
LEASE_HELD_UNTIL = int(time.time()) + 3600  # ``kanban_view`` compares this against the real epoch

#: (id, title, assignee, status, consecutive_failures, claim_expires, worker_pid)
BOARD_ROWS = [
    ("t-blocked", "Waiting on a decision", "mica", "blocked", 0, None, None),
    ("t-stalled", "Index rebuild", "mica", "running", 0, LEASE_EXPIRED_AT, 4242),
    ("t-hold", "Still working", "runa", "running", 0, LEASE_HELD_UNTIL, 99),
    ("t-done", "Ship notes", "mica", "done", 0, None, None),
    ("t-crash", "Crashing step", "mica", "running", 3, LEASE_EXPIRED_AT, 77),
]

NODES = {
    "n-blocked": ("n-blocked", "task", "Waiting on a decision"),
    "n-stalled": ("n-stalled", "task", "Index rebuild"),
    "n-hold": ("n-hold", "task", "Still working"),
    "n-done": ("n-done", "task", "Ship notes"),
    "n-crash": ("n-crash", "task", "Crashing step"),
}
END = ("end", "terminal", "Done")


def _write_board(path: Path) -> None:
    conn = sqlite3.connect(path)
    conn.executescript(DDL)
    conn.executemany(
        "INSERT INTO tasks (id, title, assignee, status, created_at, consecutive_failures,"
        " claim_expires, worker_pid, body) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [(tid, title, who, status, EARLIER_ISO, failures, expires, pid,
          "body carries the marker this reader is not allowed to see")
         for tid, title, who, status, failures, expires, pid in BOARD_ROWS])
    conn.commit()
    conn.close()


class PureMath(unittest.TestCase):
    """Budget arithmetic and the policy rows, with no database in sight."""

    def _budget(self, *, used=0, per_node=None, per_cause=None, cap=2):
        return {"used": used, "per_node": per_node or {}, "per_node_cause": per_cause or {},
                "workflow_cap": cap, "node_cap_default": 1}

    def test_timestamps_we_cannot_read_age_nothing(self) -> None:
        self.assertIsNone(advisor._parse_ts("yesterday"))
        self.assertIsNone(advisor._parse_ts(""))
        self.assertIsNotNone(advisor._parse_ts(T0_ISO))
        self.assertIsNotNone(advisor._parse_ts("2026-12-01T12:00:00Z"))
        self.assertIsNone(advisor._age_seconds("not a date", T0))

    def test_the_boards_own_epoch_seconds_actually_age(self) -> None:
        """`tasks.created_at` / `started_at` / `completed_at` are epoch seconds on a real board.

        An ISO-only reader is not a harmless simplification: every duration we print aged nothing, so § 8's
        "running for X" and the waiting-on wording both went silently blank against the real host while the
        suite — whose fixtures are ISO strings — stayed green. `claim_expires` is `int(time.time()) + ttl`,
        the same unit, so a bare number is read as epoch seconds and nothing else is guessed at.
        """
        epoch = int(T0.timestamp())
        self.assertEqual(T0.replace(microsecond=0), advisor._parse_ts(epoch))
        self.assertEqual(T0.replace(microsecond=0), advisor._parse_ts(str(epoch)))
        self.assertIsNone(advisor._parse_ts(True), "a flag is not a timestamp")
        self.assertIsNone(advisor._parse_ts(10 ** 30), "a number off the calendar ages nothing")
        running = advisor._since_text({"status": "running", "started_at": epoch - 5400,
                                       "created_at": epoch - 9000}, T0)
        self.assertIn("running for", running)
        self.assertIn("hour", running)
        waiting = advisor._since_text({"status": "blocked", "started_at": None,
                                       "created_at": epoch - 9000}, T0)
        self.assertIn("on the board for", waiting)
        self.assertEqual("", advisor._since_text({"status": "blocked"}, T0))

    def test_age_is_worded_for_a_reader_not_a_database(self) -> None:
        self.assertIn("minute", advisor._human_age(90))
        self.assertIn("hour", advisor._human_age(4 * 3600))
        self.assertIn("day", advisor._human_age(3 * 86400))

    def test_a_node_that_never_asked_for_retries_gets_none(self) -> None:
        node = model.Node(id="n1", type="task", title="Quiet node")
        self.assertEqual(node.max_automatic_retries, 0)
        allowed, why = advisor.recovery_allowance(node, self._budget(), "failed_attempt",
                                                 policy.Limits())
        self.assertFalse(allowed)
        self.assertIn("max_automatic_retries=0", why)

    def test_one_automatic_recovery_per_node_per_cause_class(self) -> None:
        node = model.Node(id="n1", type="task", title="Retry once", max_automatic_retries=1)
        limits = policy.Limits(max_automatic_retries=1)
        allowed, _why = advisor.recovery_allowance(node, self._budget(), "failed_attempt", limits)
        self.assertTrue(allowed)
        spent = self._budget(per_node={"n1": 1}, per_cause={"n1|failed_attempt": 1})
        allowed, why = advisor.recovery_allowance(node, spent, "failed_attempt", limits)
        self.assertFalse(allowed)
        self.assertIn("one automatic recovery", why)
        # A different cause class on the same node is a different problem, but the node's own retry
        # allowance still applies, so a second cause stops too.
        allowed, why = advisor.recovery_allowance(node, spent, "stalled_run", limits)
        self.assertFalse(allowed)
        self.assertIn("1/1", why)

    def test_the_global_budget_is_a_hard_stop(self) -> None:
        node = model.Node(id="n1", type="task", title="Retry", max_automatic_retries=5)
        limits = policy.Limits(max_automatic_retries=5, max_automatic_recoveries_per_workflow=2)
        budget = self._budget(used=2, cap=2)
        allowed, why = advisor.recovery_allowance(node, budget, "failed_attempt", limits)
        self.assertFalse(allowed)
        self.assertIn("global recovery budget", why)
        self.assertIn("Needs Attention", why)

    def test_the_node_cap_never_exceeds_the_policy_cap(self) -> None:
        node = model.Node(id="n1", type="task", title="Wishful node", max_automatic_retries=99)
        limits = policy.Limits(max_automatic_retries=1)
        budget = self._budget(per_node={"n1": 1})
        allowed, why = advisor.recovery_allowance(node, budget, "failed_attempt", limits)
        self.assertFalse(allowed)
        self.assertIn("1/1", why, "the policy cap, not the node's wish, decides")

    def test_new_limits_survive_the_json_round_trip(self) -> None:
        limits = policy.Limits(max_automatic_recoveries_per_workflow=5, blocked_attention_window_s=90)
        back = policy.Limits.from_json(json.loads(limits.to_json()))
        self.assertEqual(back.max_automatic_recoveries_per_workflow, 5)
        self.assertEqual(back.blocked_attention_window_s, 90)
        self.assertEqual(back.breaches({"automatic_recoveries": 6}), ["automatic_recoveries"])

    def test_the_advisor_and_agents_may_never_install_the_trigger(self) -> None:
        for caller in (policy.ADVISOR_CALLER, policy.AGENT_CALLER):
            for mode in policy.MODES:
                decision = policy.check(policy.ACTION_SCHEDULE_ADVISOR, mode=mode, caller=caller)
                self.assertFalse(decision.allowed, f"{caller} was allowed to schedule in {mode}")
        for mode in policy.MODES:
            decision = policy.check(policy.ACTION_SCHEDULE_ADVISOR, mode=mode,
                                    caller=policy.USER_CALLER)
            self.assertTrue(decision.allowed, f"the user was denied in {mode}")
            self.assertIn(policy.REQ_USER_CONFIRMATION, decision.requires)
            unmet = policy.unmet_requires(decision, door=policy.DOOR_UI, facts={"confirmed": False})
            self.assertIn(policy.REQ_USER_CONFIRMATION, unmet)

    def test_the_job_is_one_named_job_that_changes_nothing_twice(self) -> None:
        job = advisor.describe_job()
        self.assertEqual(job["name"], "hermes-orchestrator-advisor")
        self.assertEqual(job["name"], advisor.ADVISOR_JOB_NAME)
        lowered = job["prompt"].lower()
        for word in ("do not create", "read-only"):
            self.assertIn(word, lowered, f"the job prompt must say {word!r} in plain words")
        self.assertTrue(any("dispatch" in line for line in job["not_done"]))


class Sweeps(unittest.TestCase):
    """The sweep, end to end, against a real board file and our own event log."""

    def setUp(self) -> None:
        self._data = tempfile.mkdtemp(prefix="hermes-orchestrator-advisor-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data
        self.boards = Path(self._data) / "boards"
        self.boards.mkdir()
        self.board_file = self.boards / "alpha.db"
        _write_board(self.board_file)

        def fake_path(board: str | None = None) -> Path:
            path = self.boards / f"{str(board or 'alpha')}.db"
            if not path.exists():
                raise kanban_view.BoardUnavailable(f"no board {path.name} in this test")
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
    def make_workflow(self, *, node_ids=("n-blocked",), board="alpha", metadata=None,
                      retries=None) -> str:
        """Write a workflow whose task nodes bind to the board rows of the same name."""
        nodes = [NODES[n] for n in node_ids]
        plan = make_graph(nodes + [END], [(n[0], "end") for n in nodes])
        if metadata or retries is not None:
            rebuilt = []
            for node in plan.nodes:
                rebuilt.append(model.Node(
                    id=node.id, type=node.type, title=node.title, assignee=node.assignee,
                    board=node.board, prompt=node.prompt,
                    max_automatic_retries=(retries if retries is not None and node.is_task
                                           else node.max_automatic_retries),
                    metadata=(metadata or {}).get(node.id, node.metadata)))
            plan = model.Graph(nodes=tuple(rebuilt), edges=plan.edges)

        def run(conn):
            wid = store.ensure_workflow(conn, key=f"wf-{self.id()}", title="Advisor flow",
                                        board=board)["id"]
            store.put_revision(conn, wid, plan, base_revision=0, actor="tester")
            return wid
        return str(db.with_write(run))

    def bind(self, wid: str, node_id: str, task_id: str) -> None:
        def run(conn):
            conn.execute(
                "INSERT OR REPLACE INTO node_task_binding (workflow_id, node_id, kanban_task_id,"
                " board, op_id, bound_at) VALUES (?, ?, ?, 'alpha', 'seed', ?)",
                (wid, node_id, task_id, EARLIER_ISO))
        db.with_write(run)

    def set_policy(self, wid: str, *, mode=policy.ASSISTED, limits=None) -> None:
        def run(conn):
            store.set_policy(conn, wid, mode=mode, limits=limits or policy.Limits(),
                             actor="tester")
        db.with_write(run)

    def log_event(self, *, type, task_id=None, ts=EARLIER_ISO, source="hook", run_id=None,
                  payload=None, reason=None, workflow_id) -> int:
        def run(conn):
            return events.append_event(
                conn, source=source, type=type, source_ref="test", ts=ts, workflow_id=workflow_id,
                kanban_task_id=task_id, board="alpha", run_id=run_id, reason=reason,
                payload=payload or {})
        return int(db.with_write(run))

    def rows(self, table, wid):
        return self.conn.execute(f"SELECT * FROM {table} WHERE workflow_id = ?", (wid,)).fetchall()

    def causes(self, out, node_id=None):
        found = {}
        for finding in out["findings"]:
            if node_id and finding["node_id"] != node_id:
                continue
            found.setdefault(finding["node_id"], []).append(finding["cause_class"])
        return found

    def board_fingerprint(self) -> bytes:
        return self.board_file.read_bytes()

    def resolve(self, attention_id: int) -> None:
        """Close an item the way ``actions.reply_attention`` does, without needing a live host."""
        def run(conn):
            conn.execute("UPDATE attention SET state = 'resolved', resolved_at = ?,"
                         " resolution = 'test: answered out of band' WHERE id = ?",
                         (T0_ISO, attention_id))
        db.with_write(run)

    def set_block(self, task_id: str, *, kind: str | None, failures: int | None = None,
                  recurrences: int = 0) -> None:
        """Set the board's own stop vocabulary for one task, as the host would have left it."""
        board = sqlite3.connect(self.board_file)
        try:
            sql = "UPDATE tasks SET block_kind = ?, block_recurrences = ?"
            args: list[object] = [kind, recurrences]
            if failures is not None:
                sql += ", consecutive_failures = ?"
                args.append(failures)
            board.execute(sql + " WHERE id = ?", (*args, task_id))
            board.commit()
        finally:
            board.close()

    def link(self, parent_id: str, child_id: str) -> None:
        """Add a dependency edge the way the host does, so the advisor reads the board's truth."""
        board = sqlite3.connect(self.board_file)
        try:
            board.execute("INSERT OR REPLACE INTO task_links (parent_id, child_id) VALUES (?, ?)",
                          (parent_id, child_id))
            board.commit()
        finally:
            board.close()

    def board_task_count(self) -> int:
        board = sqlite3.connect(self.board_file)
        try:
            return int(board.execute("SELECT COUNT(*) FROM tasks").fetchone()[0])
        finally:
            board.close()

    # --- the read-only promise --------------------------------------------
    def test_a_read_only_sweep_writes_nothing_at_all(self) -> None:
        wid = self.make_workflow(node_ids=("n-blocked", "n-stalled"))
        self.bind(wid, "n-blocked", "t-blocked")
        self.bind(wid, "n-stalled", "t-stalled")
        before_events = self.conn.execute("SELECT COUNT(*) FROM event").fetchone()[0]
        board_before = self.board_fingerprint()

        out = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)

        self.assertTrue(out["findings"], "the sweep found nothing on a board with a stalled task")
        self.assertFalse(out["applied"])
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM attention").fetchone()[0], 0)
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM event").fetchone()[0],
                         before_events)
        self.assertEqual(self.rows("projection", wid), [])
        self.assertEqual(self.board_fingerprint(), board_before, "I2: a sweep never writes Kanban")
        self.assertTrue(any("read-only sweep" in g for g in out["gaps"]))

    # --- blocked too long --------------------------------------------------
    def test_the_first_sweep_only_notes_when_it_first_saw_a_blocker(self) -> None:
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        self.set_policy(wid, limits=policy.Limits(blocked_attention_window_s=3600))

        out = db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))

        self.assertEqual(out["summary"]["observations"], 1)
        self.assertNotIn("blocked_too_long", self.causes(out).get("n-blocked", []))
        observations = self.conn.execute(
            "SELECT * FROM event WHERE type = ?", (advisor.EVENT_OBSERVED_BLOCKED,)).fetchall()
        self.assertEqual(len(observations), 1)
        self.assertIn("we do not own a status timestamp", observations[0]["honesty"])

    def test_the_observation_is_written_once_however_often_we_sweep(self) -> None:
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        for _ in range(3):
            db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))
        self.assertEqual(self.conn.execute(
            "SELECT COUNT(*) FROM event WHERE type = ?",
            (advisor.EVENT_OBSERVED_BLOCKED,)).fetchone()[0], 1)

    def test_a_blocker_past_the_window_becomes_an_item_that_quotes_the_reason(self) -> None:
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        self.set_policy(wid, limits=policy.Limits(blocked_attention_window_s=3600))
        self.log_event(workflow_id=wid, type=advisor.EVENT_OBSERVED_BLOCKED, task_id="t-blocked",
                       source="cron", ts=(T0 - timedelta(hours=3)).isoformat())
        self.log_event(workflow_id=wid, type="kanban.task.blocked", task_id="t-blocked",
                       reason="blocked", payload={"reason": "needs the API key from platform"})

        out = db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))

        finding = next(f for f in out["findings"] if f["cause_class"] == "blocked_too_long")
        self.assertIn("needs the API key from platform", finding["observed_cause"])
        self.assertIn("3 hour", finding["problem"])
        self.assertGreaterEqual(finding["evidence"]["blocked_seconds"], 3600)
        item = next(i for i in out["items"] if i["cause_class"] == "blocked_too_long")
        self.assertTrue(item["opened"])
        row = next(r for r in self.rows("attention", wid) if r["id"] == item["id"])
        self.assertEqual(row["state"], "open")
        self.assertIn("mode=assisted", row["mode_context"])

    def _blocked_past_the_window(self, wid: str) -> dict:
        self.set_policy(wid, limits=policy.Limits(blocked_attention_window_s=3600))
        self.log_event(workflow_id=wid, type=advisor.EVENT_OBSERVED_BLOCKED, task_id="t-blocked",
                       source="cron", ts=(T0 - timedelta(hours=3)).isoformat())
        out = db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))
        return next(f for f in out["findings"] if f["cause_class"] == "blocked_too_long")

    def test_a_card_waiting_for_a_person_says_so_and_asks_for_an_answer(self) -> None:
        """`needs_input` is the one stop where the fix is a reply, so the item must lead with that."""
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        self.set_block("t-blocked", kind="needs_input")
        finding = self._blocked_past_the_window(wid)
        self.assertIn("a person is needed", finding["observed_cause"])
        self.assertIn("dependency claim turned out to have nothing open", finding["observed_cause"],
                      "the host files an empty dependency claim under the same word, and saying only "
                      "'a person is needed' would be a guess about which one this is")
        self.assertIn("block_kind='needs_input'", finding["observed_cause"])
        self.assertEqual(finding["options"][0],
                         "answer it on the task with orchestrator_reply_attention")
        self.assertEqual(finding["evidence"]["block_kind"], "needs_input")

    def test_a_card_waiting_on_a_parent_is_not_reported_as_a_failure(self) -> None:
        """Sequential work that is merely slow must not read as something having gone wrong."""
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        self.set_block("t-blocked", kind="dependency")
        finding = self._blocked_past_the_window(wid)
        self.assertIn("sequential work, not a failure", finding["observed_cause"])
        self.assertEqual(finding["options"][0], "look at the parent, not at this card")

    def test_a_card_the_host_stopped_retrying_is_named_as_a_stopped_run(self) -> None:
        """No block kind plus a failure counter is how the breaker parks a card (kanban_db.py:3118-3121).

        Proven against the real host in the step-8 walkthrough: a deliberate failure through
        `_record_task_failure(..., force_trip=True)` leaves `status='blocked'`, `block_kind=NULL`,
        `consecutive_failures=1` and no `blocked` audit event — nothing on the board says "failed" in
        words, so this pair of facts is the only evidence there is.
        """
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        self.set_block("t-blocked", kind=None, failures=1)
        finding = self._blocked_past_the_window(wid)
        self.assertIn("failure breaker stopped this card", finding["observed_cause"])
        self.assertEqual(finding["options"][0],
                         "read the worker's session output before deciding anything")
        self.assertEqual(finding["evidence"]["consecutive_failures"], 1)

    def test_a_dependency_block_names_the_parent_and_says_what_it_is_doing(self) -> None:
        """"Look at the parent" is only useful if the item says which parent and what holds it up.

        The links come from the Reconciler's own `task_links` read, so this is the board's truth: a card
        the plan gates on another one, with the parent sitting `running`.
        """
        wid = self.make_workflow(node_ids=("n-blocked", "n-hold"))
        self.bind(wid, "n-blocked", "t-blocked")
        self.bind(wid, "n-hold", "t-hold")
        self.set_block("t-blocked", kind="dependency")
        self.link("t-hold", "t-blocked")
        finding = self._blocked_past_the_window(wid)
        self.assertIn("it waits on t-hold, which is running", finding["observed_cause"])
        self.assertIn("node 'n-hold' of this workflow", finding["observed_cause"])
        self.assertIn("the gate is t-hold, a task of this workflow", finding["options"][0],
                      "a card gated on something is answered by looking at the gate first")
        self.assertEqual(finding["evidence"]["parents"], ["t-hold"],
                         "the pane reads the structured facts, not the sentence")
        self.assertTrue(finding["evidence"]["parents_read_ok"])

    def test_a_parent_that_is_not_ours_says_so_instead_of_guessing_its_state(self) -> None:
        """Another workflow's task is not ours to read or judge (§ 2 ownership)."""
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        self.set_block("t-blocked", kind="dependency")
        self.link("t-someone-elses", "t-blocked")
        finding = self._blocked_past_the_window(wid)
        self.assertIn("t-someone-elses, which is not a task of this workflow", finding["observed_cause"])
        self.assertIn("the gate is t-someone-elses, which is not a task of this workflow",
                      " ".join(finding["options"]))
        self.assertNotIn("a task of this workflow: see what is holding it up",
                         " ".join(finding["options"]),
                         "we do not advise touching a task that belongs to someone else")

    def test_a_card_waiting_for_a_person_also_names_its_gate(self) -> None:
        """`needs_input` and an open parent are not alternatives — a stopped card can have both.

        Proven live (step 9): a worker blocks, then a dependency is linked onto the stopped card, so the
        board carries `needs_input` *and* an edge. The gate still has to be named first, because an
        answer that lets the card start while its parent is mid-run is a card that cannot run.
        """
        wid = self.make_workflow(node_ids=("n-blocked", "n-hold"))
        self.bind(wid, "n-blocked", "t-blocked")
        self.bind(wid, "n-hold", "t-hold")
        self.set_block("t-blocked", kind="needs_input")
        self.link("t-hold", "t-blocked")
        finding = self._blocked_past_the_window(wid)
        self.assertIn("it waits on t-hold, which is running", finding["observed_cause"])
        self.assertIn("the gate is t-hold", finding["options"][0])
        self.assertIn("answer it on the task with orchestrator_reply_attention", finding["options"][1],
                      "the host's own reason for stopping still matters, it just is not the first move")

    def test_links_we_cannot_read_are_reported_as_unknown_not_as_absent(self) -> None:
        """A missing `task_links` table means the board is older than the feature, not that nothing gates."""
        board = sqlite3.connect(self.board_file)
        try:
            board.execute("DROP TABLE task_links")
            board.commit()
        finally:
            board.close()
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        self.set_block("t-blocked", kind="dependency")
        finding = self._blocked_past_the_window(wid)
        self.assertIn("could not be read this sweep", finding["observed_cause"])
        self.assertFalse(finding["evidence"]["parents_read_ok"])
        self.assertEqual(finding["evidence"]["parents"], [],
                         "empty means we could not see, and the flag above is what says so")
        self.assertNotIn("no parent for this card", finding["observed_cause"])

    def test_a_dependency_word_with_no_link_on_the_board_says_both(self) -> None:
        """The card claims to wait, the board shows no edge — we print both facts, not the tidier one.

        This is the shape `dependency_drift` raises on its own terms; the blocker text still has to be
        readable on its own, because a person reads the item and not the detector that produced it.
        """
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        self.set_block("t-blocked", kind="dependency")
        finding = self._blocked_past_the_window(wid)
        self.assertIn("sequential work, not a failure", finding["observed_cause"])
        self.assertIn("the board shows no parent for this card", finding["observed_cause"])

    def test_the_host_four_words_are_the_only_ones_we_claim_to_read(self) -> None:
        """A kind we have never seen stays the host's word, not our nearest guess."""
        self.assertEqual(sorted(k for k in advisor._BLOCK_MEANING if k),
                         ["capability", "dependency", "needs_input", "transient"])
        meaning, first_move = advisor._stopped_meaning("quantum", 0)
        self.assertEqual((meaning, first_move), advisor._NO_EVIDENCE)

    def test_a_fresh_blocker_is_not_yet_a_problem(self) -> None:
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        self.set_policy(wid, limits=policy.Limits(blocked_attention_window_s=3600))
        self.log_event(workflow_id=wid, type=advisor.EVENT_OBSERVED_BLOCKED, task_id="t-blocked",
                       source="cron", ts=(T0 - timedelta(minutes=10)).isoformat())
        out = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)
        self.assertNotIn("blocked_too_long", self.causes(out).get("n-blocked", []))

    # --- stalled runs ------------------------------------------------------
    def test_an_expired_lease_is_stalled_and_a_held_one_is_not(self) -> None:
        wid = self.make_workflow(node_ids=("n-stalled", "n-hold"))
        self.bind(wid, "n-stalled", "t-stalled")
        self.bind(wid, "n-hold", "t-hold")
        out = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)
        self.assertIn("stalled_run", self.causes(out).get("n-stalled", []))
        self.assertNotIn("stalled_run", self.causes(out).get("n-hold", []))
        finding = next(f for f in out["findings"] if f["cause_class"] == "stalled_run")
        self.assertEqual(finding["evidence"]["lease_state"], "expired")
        self.assertIn("expired lease is not", finding["recommendation"],
                      "the recommendation must not claim the work failed")

    # --- failed attempts and bounded recovery ------------------------------
    def test_a_failing_worker_exit_is_recorded_verbatim_and_never_retried(self) -> None:
        wid = self.make_workflow(node_ids=("n-crash",))
        self.bind(wid, "n-crash", "t-crash")
        self.set_policy(wid, mode=policy.MANUAL)
        self.log_event(workflow_id=wid, type="kanban.worker.exited", task_id="t-crash",
                       run_id=4711, reason="worker exited",
                       payload={"outcome": "crashed", "exit_code": 137, "retry_status": "gave_up"})
        board_before = self.board_fingerprint()
        tasks_before = self.board_task_count()

        out = db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))

        finding = next(f for f in out["findings"] if f["cause_class"] == "failed_attempt")
        self.assertEqual(finding["evidence"]["consecutive_failures"], 3)
        self.assertEqual(finding["evidence"]["failure_limit"], reconcile.FAILURE_LIMIT)
        self.assertFalse(finding["evidence"]["recovery_allowed"],
                         "the default node declares no retries")
        attempts = self.rows("attempt", wid)
        self.assertEqual(len(attempts), 1)
        self.assertEqual(attempts[0]["outcome"], "crashed", "the host's own word, quoted")
        self.assertEqual(attempts[0]["recovery"], 0, "the advisor recorded, it did not recover")
        self.assertEqual(json.loads(attempts[0]["evidence"])["observed_from"],
                         "kanban.worker.exited")
        decisions = store.recent_decisions(self.conn, wid)
        self.assertTrue(any(d["action"] == policy.ACTION_CREATE_RECOVERY for d in decisions))
        denial = next(d for d in decisions if d["action"] == policy.ACTION_CREATE_RECOVERY)
        self.assertEqual(json.loads(denial["context"])["context"]["executed_by_advisor"], False)
        self.assertEqual(out["proposals"], [])
        self.assertEqual(self.board_fingerprint(), board_before)
        self.assertEqual(self.board_task_count(), tasks_before, "a proposal is not a new task")

    def test_a_declared_retry_allowance_yields_a_proposal_and_no_new_task(self) -> None:
        wid = self.make_workflow(node_ids=("n-crash",), retries=1)
        self.bind(wid, "n-crash", "t-crash")
        self.set_policy(wid, mode=policy.ASSISTED,
                        limits=policy.Limits(max_automatic_retries=1,
                                             max_automatic_recoveries_per_workflow=2))
        self.log_event(workflow_id=wid, type="kanban.worker.exited", task_id="t-crash",
                       run_id=99, payload={"outcome": "error", "exit_code": 1})

        out = db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))

        self.assertEqual(len(out["proposals"]), 1)
        self.assertFalse(out["proposals"][0]["executed"], "the advisor proposes; it never executes")
        event_types = [r["type"] for r in self.rows("event", wid)]
        self.assertIn(advisor.EVENT_RECOVERY_PROPOSED, event_types)
        self.assertEqual(self.board_task_count(), len(BOARD_ROWS))
        options = next(f for f in out["findings"]
                       if f["cause_class"] == "failed_attempt")["options"]
        self.assertTrue(any("orchestrator_create_tasks" in o for o in options),
                        "the option to execute the proposal must be named")

    def _crashing_node_with_one_retry(self) -> str:
        wid = self.make_workflow(node_ids=("n-crash",), retries=1)
        self.bind(wid, "n-crash", "t-crash")
        self.set_policy(wid, mode=policy.ASSISTED,
                        limits=policy.Limits(max_automatic_retries=1,
                                             max_automatic_recoveries_per_workflow=2))
        self.log_event(workflow_id=wid, type="kanban.worker.exited", task_id="t-crash",
                       run_id=201, payload={"outcome": "error", "exit_code": 1})
        return wid

    def test_one_open_item_gets_one_proposal_however_many_sweeps_pass(self) -> None:
        """A proposal belongs to an item, not to a sweep.

        With the cron job enabled this runs every fifteen minutes. Before this rule one stuck node
        appended `orchestrator.recovery.proposed` and a `create_recovery` policy_decision row 96 times a
        day for a decision nobody had been asked to make — an audit log that buries the one thing a
        person is meant to see.
        """
        wid = self._crashing_node_with_one_retry()
        for _ in range(3):
            db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))
        proposals = [r for r in self.rows("event", wid)
                     if r["type"] == advisor.EVENT_RECOVERY_PROPOSED]
        self.assertEqual(len(proposals), 1, "the proposal is made once per open item")
        decisions = [d for d in store.recent_decisions(self.conn, wid)
                     if d["action"] == policy.ACTION_CREATE_RECOVERY]
        self.assertEqual(len(decisions), 1, "no decision is recorded that nobody was asked for")
        items = [r for r in self.rows("attention", wid)
                 if r["cause_class"] == "failed_attempt" and r["state"] == "open"]
        self.assertEqual(len(items), 1)
        self.assertEqual(json.loads(proposals[0]["payload"])["attention_id"], items[0]["id"],
                         "the proposal points at the item a person is meant to answer")

    def test_the_loop_continues_after_the_person_answers(self) -> None:
        """Resolving is a decision, not a mute button: if it is still failing, say so once more."""
        wid = self._crashing_node_with_one_retry()
        db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))
        item = next(r for r in self.rows("attention", wid) if r["cause_class"] == "failed_attempt")
        self.resolve(item["id"])
        self.log_event(workflow_id=wid, type="kanban.worker.exited", task_id="t-crash",
                       run_id=202, payload={"outcome": "error", "exit_code": 1})

        db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))

        open_items = [r for r in self.rows("attention", wid)
                      if r["cause_class"] == "failed_attempt" and r["state"] == "open"]
        self.assertEqual(len(open_items), 1, "a fresh item for the unanswered problem")
        self.assertGreater(open_items[0]["id"], item["id"])
        self.assertEqual(len([r for r in self.rows("event", wid)
                              if r["type"] == advisor.EVENT_RECOVERY_PROPOSED]), 2,
                         "a second proposal, tied to the second item — not one per sweep")

    def test_an_unspent_budget_says_what_it_counts_and_what_actually_bounds_retries(self) -> None:
        """`within budget` must not read like a guarantee this plugin has no door to spend."""
        node = model.Node(id="n-crash", type="task", title="Crashing step", max_automatic_retries=1)
        budget = {"used": 0, "per_node": {}, "per_node_cause": {}, "workflow_cap": 2,
                  "node_cap_default": 1}
        allowed, why = advisor.recovery_allowance(node, budget, "failed_attempt",
                                                  policy.Limits(max_automatic_retries=1))
        self.assertTrue(allowed)
        self.assertIn("attempt", why)
        self.assertIn("no door in this plugin writes one", why)
        self.assertIn("REQUIREMENTS.md A14", why, "the reader can look up what is missing")

    def test_the_budget_is_spent_once_and_then_says_so(self) -> None:
        wid = self.make_workflow(node_ids=("n-crash",), retries=1)
        self.bind(wid, "n-crash", "t-crash")
        self.set_policy(wid, mode=policy.ASSISTED,
                        limits=policy.Limits(max_automatic_retries=1,
                                             max_automatic_recoveries_per_workflow=2))
        self.log_event(workflow_id=wid, type="kanban.worker.exited", task_id="t-crash",
                       run_id=101, payload={"outcome": "error", "exit_code": 1})
        db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))
        # Record a recovery we would have counted, then sweep again for the same cause.
        def spend(conn):
            conn.execute(
                "INSERT INTO attempt (workflow_id, node_id, kanban_task_id, run_id, outcome,"
                " reason, recovery, evidence, observed_at) VALUES (?, 'n-crash', 't-crash', 102,"
                " 'error', 'recovery run', 1, ?, ?)",
                (wid, json.dumps({"cause_class": "failed_attempt"}), T0_ISO))
        db.with_write(spend)

        out = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)
        budget = out["workflows"][0]["budget"]
        self.assertEqual(budget["used"], 1)
        self.assertEqual(budget["per_node_cause"]["n-crash|failed_attempt"], 1)
        finding = next(f for f in out["findings"] if f["cause_class"] == "failed_attempt")
        self.assertFalse(finding["evidence"]["recovery_allowed"])
        self.assertIn("one automatic recovery", finding["recommendation"])

    # --- contract, policy, degradation -------------------------------------
    def test_a_finished_node_whose_criteria_are_unevidenced_raises_contract_unmet(self) -> None:
        wid = self.make_workflow(node_ids=("n-done",),
                                 metadata={"n-done": {"acceptance": ["CHANGELOG entry linked"]}})
        self.bind(wid, "n-done", "t-done")
        self.log_event(workflow_id=wid, type="kanban.task.completed", task_id="t-done",
                       payload={"summary": "wrote the notes and closed the card"})
        out = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)
        finding = next(f for f in out["findings"] if f["cause_class"] == "contract_unmet")
        self.assertIn("CHANGELOG entry linked", finding["evidence"]["missing"])
        self.assertTrue(any("kind=review" in o for o in finding["options"]))

    def test_criteria_the_completion_summary_meets_raise_nothing(self) -> None:
        wid = self.make_workflow(node_ids=("n-done",),
                                 metadata={"n-done": {"acceptance": ["CHANGELOG entry linked"]}})
        self.bind(wid, "n-done", "t-done")
        self.log_event(workflow_id=wid, type="kanban.task.completed", task_id="t-done",
                       payload={"summary": "done — CHANGELOG entry linked in the PR body"})
        out = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)
        self.assertNotIn("contract_unmet", self.causes(out).get("n-done", []))

    def test_too_many_running_tasks_is_a_breach_that_names_the_denied_next_step(self) -> None:
        wid = self.make_workflow(node_ids=("n-stalled", "n-hold"))
        self.bind(wid, "n-stalled", "t-stalled")
        self.bind(wid, "n-hold", "t-hold")
        self.set_policy(wid, limits=policy.Limits(max_parallel_tasks=1))
        out = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)
        finding = next(f for f in out["findings"] if f["cause_class"] == "policy_breach")
        self.assertEqual(finding["evidence"]["usage"]["parallel_tasks"], 2)
        self.assertIn("parallel_tasks", finding["evidence"]["breached"])
        self.assertIn("already denied", finding["recommendation"])

    def test_limits_we_cannot_observe_are_stated_as_gaps_not_as_zeroes(self) -> None:
        wid = self.make_workflow(node_ids=("n-hold",))
        self.bind(wid, "n-hold", "t-hold")
        out = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)
        self.assertTrue(any("tokens, cost and wall-clock are not observable" in g
                            for g in out["gaps"]))

    def test_a_degraded_probe_surfaces_as_silent_degradation(self) -> None:
        wid = self.make_workflow(node_ids=("n-hold",))
        self.bind(wid, "n-hold", "t-hold")

        def degrade(conn):
            conn.execute(
                "INSERT INTO preflight (id, component, capability, status, detail, evidence,"
                " fallback, checked_at) VALUES ('mutation_door', 'actions', 'create_tasks',"
                " 'degraded', 'no write ever ran here', 'source read', "
                "'gateway-lifetime reads only', ?)", (T0_ISO,))
        db.with_write(degrade)

        out = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)
        finding = next(f for f in out["findings"] if f["cause_class"] == "silent_degradation")
        self.assertEqual(finding["evidence"]["checks"]["mutation_door"], "degraded")
        self.assertIn("gateway-lifetime reads only", finding["observed_cause"])

    # --- dedupe, cost, ordering --------------------------------------------
    def test_one_item_per_cause_and_the_next_sweep_reuses_it(self) -> None:
        # n-stalled is deliberately left unbound: its cause keeps being reported, so this exercises
        # the dedupe index rather than a detector that went quiet for another reason.
        wid = self.make_workflow(node_ids=("n-blocked", "n-stalled"))
        self.bind(wid, "n-blocked", "t-blocked")
        first = db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))
        self.assertGreater(first["summary"]["items_opened"], 0)
        self.assertEqual(first["summary"]["items_existing"], 0)
        ids = sorted(i["id"] for i in first["items"])

        # Same clock, same findings: nothing new may be opened, and the existing item is reused.
        second = db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))
        self.assertEqual(second["summary"]["items_opened"], 0, "the same cause must not stack up")
        self.assertEqual(sorted(i["id"] for i in second["items"]), ids)
        self.assertEqual(second["summary"]["items_existing"], len(ids))
        self.assertEqual(len(self.rows("attention", wid)), len(ids))

        # Five hours on, the blocked task crosses its window: that is a *different* cause class, so
        # it earns its own item while the first one stays a single row.
        third = db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True,
                                                          now=T0 + timedelta(hours=5)))
        opened = [i for i in third["items"] if i["opened"]]
        self.assertEqual([i["cause_class"] for i in opened], ["blocked_too_long"])
        self.assertEqual(len(self.rows("attention", wid)), len(ids) + 1)
        self.assertEqual(self.conn.execute(
            "SELECT COUNT(*) FROM attention WHERE state = 'open'").fetchone()[0], len(ids) + 1)

    def test_an_open_item_quiets_the_detector_that_caused_it(self) -> None:
        wid = self.make_workflow(node_ids=("n-stalled",))
        self.bind(wid, "n-stalled", "t-stalled")
        first = db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))
        opened = [i for i in first["items"] if i["opened"]]
        self.assertEqual([i["cause_class"] for i in opened], ["stalled_run"])

        second = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)
        self.assertNotIn("stalled_run", self.causes(second).get("n-stalled", []),
                         "an open item is the same problem, not a new one")
        # Read the projection from a fresh read-only reconcile: the stored row is older than the
        # item, and the point here is what a reader sees *now* (§ 12).
        def projected() -> str:
            recon = reconcile.sweep_workflow(self.conn, wid)
            return {q["node_id"]: q for q in recon["projections"]}["n-stalled"]["derived_state"]

        self.assertEqual(projected(), "blocked",
                         "§ 12: a node with an open item presents as Needs Attention")

        # Resolve it and the same evidence speaks up again — silence is not a fix.
        self.resolve(opened[0]["id"])
        third = advisor.run_sweep(self.conn, workflow_id=wid, apply=False, now=T0)
        self.assertIn("stalled_run", self.causes(third).get("n-stalled", []))

    def test_the_sweep_logs_its_own_cost_and_reconciles_before_concluding(self) -> None:
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))
        sweep_events = [r for r in self.conn.execute(
            "SELECT * FROM event WHERE type = ?", (advisor.EVENT_SWEEP,)).fetchall()]
        self.assertEqual(len(sweep_events), 1)
        payload = json.loads(sweep_events[0]["payload"])
        self.assertEqual(payload["cost"]["board_reads"], 3,
                         "one board listing, one snapshot for the bound ids, one read of task_links"
                         " for the dependency check — three reads per sweep, not one per node")
        self.assertEqual(payload["summary"]["workflows"], 1)
        self.assertIn("summary", payload)
        self.assertEqual(sweep_events[0]["source"], "cron", "the default trigger is the named job")
        projections = {r["node_id"]: r for r in self.rows("projection", wid)}
        self.assertEqual(projections["n-blocked"]["kanban_status"], "blocked")
        self.assertEqual(projections["n-blocked"]["basis"], "read",
                         "§ 9: the board is re-read before anything is concluded")

    def test_a_ui_triggered_sweep_says_so_in_the_log(self) -> None:
        wid = self.make_workflow(node_ids=("n-blocked",))
        self.bind(wid, "n-blocked", "t-blocked")
        advisor.sweep_now(workflow_id=wid)
        row = self.conn.execute("SELECT * FROM event WHERE type = ?",
                                (advisor.EVENT_SWEEP,)).fetchone()
        self.assertEqual(row["source"], "ui")

    def test_the_board_is_untouched_by_an_applying_sweep(self) -> None:
        wid = self.make_workflow(node_ids=("n-blocked", "n-stalled", "n-crash", "n-done"))
        self.bind(wid, "n-blocked", "t-blocked")
        self.bind(wid, "n-stalled", "t-stalled")
        self.bind(wid, "n-crash", "t-crash")
        self.bind(wid, "n-done", "t-done")
        before = self.board_fingerprint()
        db.with_write(lambda tx: advisor.run_sweep(tx, apply=True, now=T0))
        self.assertEqual(self.board_fingerprint(), before)

    def test_reconcile_findings_arrive_as_items_with_their_own_cause_class(self) -> None:
        wid = self.make_workflow(node_ids=("n-blocked", "n-stalled"))
        self.bind(wid, "n-blocked", "t-blocked")
        # n-stalled is deliberately unbound: the Reconciler's own finding must reach the list.
        out = db.with_write(lambda tx: advisor.run_sweep(tx, workflow_id=wid, apply=True, now=T0))
        causes = {f["cause_class"] for f in out["findings"]}
        self.assertIn(reconcile.CAUSE_UNBOUND_NODE, causes)
        self.assertIn(reconcile.CAUSE_UNBOUND_NODE, {i["cause_class"] for i in out["items"]})


class CronDoor(unittest.TestCase):
    """The Unattended path (§ 9): one named job the user enables, or an honest fallback."""

    def setUp(self) -> None:
        self._data = tempfile.mkdtemp(prefix="hermes-orchestrator-cron-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data
        self.conn = db.connect(create=True)
        self.addCleanup(self.conn.close)

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data, ignore_errors=True)

    def test_an_absent_cron_module_is_reported_as_a_fallback_not_a_failure(self) -> None:
        probe = advisor.probe_cron_door()
        # The test environment has no host cron package, which is exactly the Standalone case.
        self.assertFalse(probe["available"])
        self.assertIsNone(probe["agent_scheduling_allowed"])
        self.assertTrue(probe["detail"].startswith("cron.plugin_api is not importable"))
        self.assertTrue(any("gateway-lifetime" in g for g in probe["gaps"]))

    def test_a_present_cron_module_is_reported_field_by_field(self) -> None:
        fake = mock.MagicMock()
        with mock.patch.dict("sys.modules", {"cron": fake, "cron.plugin_api": fake.plugin_api}):
            probe = advisor.probe_cron_door()
        self.assertTrue(probe["available"])
        self.assertTrue(probe["ensure_named_job"])
        self.assertIsInstance(probe["agent_scheduling_allowed"], bool)

    def test_a_failing_scheduling_probe_stays_unknown_rather_than_permitted(self) -> None:
        fake = mock.MagicMock()
        fake.plugin_api.agent_scheduling_allowed.side_effect = RuntimeError("no config.yaml")
        with mock.patch.dict("sys.modules", {"cron": fake, "cron.plugin_api": fake.plugin_api}):
            probe = advisor.probe_cron_door()
        self.assertIsNone(probe["agent_scheduling_allowed"])
        self.assertTrue(any("unknown, not permitted" in g for g in probe["gaps"]))

    def test_an_unconfirmed_request_is_refused_and_the_refusal_is_audited(self) -> None:
        out = db.with_write(lambda tx: advisor.enable_job(tx, confirmed=False,
                                                          mode=policy.UNATTENDED, door="ui"))
        self.assertFalse(out["ok"])
        self.assertFalse(out["created"])
        self.assertFalse(out["decision"]["allowed"])
        self.assertIn(policy.REQ_USER_CONFIRMATION, out["decision"]["reason"])
        types = [r["type"] for r in self.conn.execute("SELECT * FROM event").fetchall()]
        self.assertIn(advisor.EVENT_JOB_REFUSED, types)
        decisions = store.recent_decisions(self.conn, "global")
        self.assertTrue(any(d["action"] == policy.ACTION_SCHEDULE_ADVISOR for d in decisions))

    def test_confirmation_still_refuses_when_the_host_door_is_absent(self) -> None:
        out = db.with_write(lambda tx: advisor.enable_job(tx, confirmed=True,
                                                          mode=policy.UNATTENDED, door="ui"))
        self.assertTrue(out["decision"]["allowed"], "the user may decide; the door is another matter")
        self.assertFalse(out["ok"])
        self.assertFalse(out["created"])
        self.assertTrue(any("gateway-lifetime" in g for g in out["gaps"]))
        row = self.conn.execute("SELECT * FROM event WHERE type = ?",
                                (advisor.EVENT_JOB_REFUSED,)).fetchone()
        self.assertIn("cron.plugin_api", row["reason"])

    def test_with_a_host_cron_api_the_one_named_job_is_requested_idempotently(self) -> None:
        fake = mock.MagicMock()
        fake.plugin_api.ensure_named_job.return_value = {"id": 12, "name": advisor.ADVISOR_JOB_NAME,
                                                        "created": True}
        with mock.patch.dict("sys.modules", {"cron": fake, "cron.plugin_api": fake.plugin_api}):
            out = db.with_write(lambda tx: advisor.enable_job(tx, confirmed=True,
                                                              mode=policy.UNATTENDED, door="ui"))
        self.assertTrue(out["ok"])
        self.assertTrue(out["created"])
        kwargs = fake.plugin_api.ensure_named_job.call_args.kwargs
        self.assertEqual(fake.plugin_api.ensure_named_job.call_args.args[0],
                         advisor.ADVISOR_JOB_NAME)
        self.assertEqual(kwargs["schedule"], advisor.ADVISOR_JOB_SCHEDULE)
        self.assertIn("Do not create", kwargs["prompt"])
        row = self.conn.execute("SELECT * FROM event WHERE type = ?",
                                (advisor.EVENT_JOB_ENABLED,)).fetchone()
        self.assertEqual(json.loads(row["payload"])["job"], advisor.ADVISOR_JOB_NAME)

    def test_a_registration_failure_is_reported_with_the_row_it_left_behind(self) -> None:
        fake = mock.MagicMock()
        error = RuntimeError("scheduler registration failed")
        error.job = {"id": 33, "name": advisor.ADVISOR_JOB_NAME}
        fake.plugin_api.ensure_named_job.side_effect = error
        with mock.patch.dict("sys.modules", {"cron": fake, "cron.plugin_api": fake.plugin_api}):
            out = db.with_write(lambda tx: advisor.enable_job(tx, confirmed=True,
                                                              mode=policy.UNATTENDED, door="ui"))
        self.assertFalse(out["ok"])
        self.assertTrue(any("half-created" in g for g in out["gaps"]))
        row = self.conn.execute("SELECT * FROM event WHERE type = ?",
                                (advisor.EVENT_JOB_REFUSED,)).fetchone()
        self.assertIn("id=33", json.loads(row["payload"])["registered_row"])


if __name__ == "__main__":  # pragma: no cover
    unittest.main()
