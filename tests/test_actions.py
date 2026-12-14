"""Tests for the mutation door: policy on the server, effects through verified tools only.

Nothing here touches a real Hermes install. ``kanban_view`` reads and ``ctx.dispatch_tool`` are
replaced with fakes whose replies are shaped like the real ones — including the two shapes that matter
most: a refusal comes back as ``{"error": …}`` inside a *successful* dispatch, and text we cannot parse
is a failed mutation, not a success.
"""

from __future__ import annotations

import json
import os
import shutil
import tempfile
import unittest

import _support  # noqa: F401  (must be imported first: sets HERMES_ORCHESTRATOR_DATA)
from _support import two_node_plan

from orchestrator import actions, db, events, idempotency, kanban_view, store, views
from orchestrator.actions import Origin


class FakeBoard:
    """Stands in for kanban_view's readers and for ctx.dispatch_tool."""

    def __init__(self, *, replies=None, tasks=None, boards=("default",), current="default",
                 assignees=("coder",)):
        self.replies = dict(replies or {})
        self.default_reply = {"ok": True, "task_id": "t-9"}
        self.calls: list[tuple[str, dict]] = []
        self.tasks = tasks if tasks is not None else [
            {"id": "t-1", "title": "First", "assignee": "coder", "status": "running",
             "session_id": "sess-1"},
            {"id": "t-2", "title": "Second", "assignee": "coder", "status": "todo",
             "session_id": None},
        ]
        self.links = {}
        self.boards = list(boards)
        self.current = current
        self.assignees = list(assignees)

    # --- ctx.dispatch_tool -------------------------------------------------
    def dispatch(self, tool: str, args: dict) -> str:
        self.calls.append((tool, dict(args)))
        reply = self.replies.get(tool, self.default_reply)
        if callable(reply):
            reply = reply(args)
        if isinstance(reply, str):
            return reply
        return json.dumps(reply)

    def tool_args(self, tool: str) -> list[dict]:
        return [a for t, a in self.calls if t == tool]

    # --- kanban_view readers ----------------------------------------------
    def patch(self, case: unittest.TestCase) -> None:
        for name, replacement in (
                ("task_list", self._task_list), ("parents_by_child", self._parents),
                ("tasks_snapshot", self._snapshot), ("list_boards", self._boards),
                ("current_board", self._current), ("assignee_probe", self._probe),
                ("availability", self._availability)):
            case.addCleanup(setattr, kanban_view, name, getattr(kanban_view, name))
            setattr(kanban_view, name, replacement)

    def _task_list(self, *, board=None, status=None, assignee=None, limit=200):
        return {"tasks": list(self.tasks), "total": len(self.tasks), "board": board,
                "limit": limit, "returned": len(self.tasks), "read_at": "now", "gaps": []}

    def _parents(self, task_ids, *, board=None):
        return {"parents": dict(self.links), "gaps": []}

    def _snapshot(self, task_ids, *, board=None):
        ids = [str(t) for t in task_ids]
        found = {t["id"]: dict(t) for t in self.tasks if t["id"] in ids}
        return {"tasks": found, "found": sorted(found), "missing": sorted(set(ids) - set(found)),
                "read_at": "now", "gaps": []}

    def _boards(self):
        return list(self.boards), []

    def _current(self):
        return self.current, [] if self.current else ["no current board"]

    def _probe(self, *, board=None):
        return {"assignees": list(self.assignees), "capabilities": {}, "source": "test",
                "observed_at": "now", "gaps": []}

    def _availability(self):
        return True, "test fake"


class ActionCase(unittest.TestCase):
    """One scratch database and one fake board per test, so counts mean what they say."""

    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-actions-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.conn = db.connect(create=True)
        self.board = FakeBoard()
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.clear_handles)

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    # --- helpers -----------------------------------------------------------
    def make_workflow(self, *, graph=None, board="default", mode="manual", status="draft",
                      bindings=None) -> str:
        """Write the fixture through one committed transaction.

        It must not stay open in ``self.conn``: every action opens its own connection and takes
        ``BEGIN IMMEDIATE``, which a held write lock on the same file would block.
        """
        head = graph or two_node_plan()

        def run(conn):
            wid = store.ensure_workflow(conn, key=f"wf-{self.id()}", title="Test workflow",
                                        board=board, actor="tester")["id"]
            store.put_revision(conn, wid, head, base_revision=0, actor="tester")
            if mode != "manual":
                store.set_policy(conn, wid, mode=mode, actor="tester")
            if status != "draft":
                store.set_status(conn, wid, status, reason="test setup", actor="tester")
            for node_id, task_id in (bindings or {}).items():
                conn.execute(
                    "INSERT OR REPLACE INTO node_task_binding (workflow_id, node_id,"
                    " kanban_task_id, board, op_id, bound_at) VALUES (?, ?, ?, ?, 'seed', 'now')",
                    (wid, node_id, task_id, board))
            return wid
        return str(db.with_write(run))

    def pause(self, wid: str, *, reason="user paused") -> None:
        db.with_write(lambda conn: store.set_status(conn, wid, "paused", reason=reason,
                                                    actor="user"))

    def delete_binding(self, wid: str, node_id: str) -> None:
        db.with_write(lambda conn: conn.execute(
            "DELETE FROM node_task_binding WHERE workflow_id = ? AND node_id = ?", (wid, node_id)))

    def decisions(self, wid: str) -> list[dict]:
        return [dict(r) for r in self.conn.execute(
            "SELECT * FROM policy_decision WHERE workflow_id = ? ORDER BY id", (wid,)).fetchall()]

    def events_of(self, type_prefix: str) -> list[dict]:
        return [dict(r) for r in self.conn.execute(
            "SELECT * FROM event WHERE type LIKE ? ORDER BY id", (f"{type_prefix}%",)).fetchall()]

    def attention(self, wid: str) -> list[dict]:
        return [dict(r) for r in self.conn.execute(
            "SELECT * FROM attention WHERE workflow_id = ? ORDER BY id", (wid,)).fetchall()]

    def claim(self, op: str) -> dict | None:
        return idempotency.peek(self.conn, op)


class TestOriginDoor(ActionCase):
    """The one thing that separates the doors: only a person can confirm."""

    def test_tool_origin_cannot_carry_confirmation(self) -> None:
        tool = Origin.tool(tool="orchestrator_handoff")
        self.assertFalse(tool.confirmed)
        self.assertEqual(tool.event_source, "tool")
        ui = Origin.ui(rpc="orchestrator.handoff", confirmed=True)
        self.assertTrue(ui.confirmed)
        self.assertEqual(ui.event_source, "ui")


class TestCreateTasks(ActionCase):

    def test_manual_without_confirmation_is_denied_and_audited(self) -> None:
        wid = self.make_workflow()
        result = actions.create_tasks(wid, origin=Origin.ui(rpc="orchestrator.create_tasks"))
        self.assertFalse(result["ok"])
        self.assertIn("confirm", result["reason"].lower())
        self.assertIn("explicit_user_confirmation", result["reason"])
        self.assertEqual(self.board.calls, [])
        # The policy row says "allowed with a requirement"; the denial is that the requirement
        # stayed unmet, and both halves are in the audit trail (I5).
        row = self.decisions(wid)[0]
        self.assertIn("explicit_user_confirmation",
                      json.loads(row["context"])["requires"])

    def test_agent_caller_cannot_confirm_even_from_the_desktop_wording(self) -> None:
        wid = self.make_workflow()
        result = actions.create_tasks(wid, origin=Origin.tool(tool="orchestrator_create_tasks"))
        self.assertFalse(result["ok"])
        self.assertEqual(self.board.calls, [])
        self.assertIsNone(self.claim(idempotency.derive_op_id("create", wid, "1", "n1", "coder")))

    def test_confirmed_creation_writes_only_through_the_tool(self) -> None:
        wid = self.make_workflow()
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
            assignees={"n1": "coder"})
        self.assertTrue(result["ok"], result["reason"])
        self.assertEqual([t for t, _ in self.board.calls], ["kanban_create"])
        args = self.board.tool_args("kanban_create")[0]
        self.assertEqual(args["assignee"], "coder")
        self.assertEqual(args["board"], "default", "the board is pinned explicitly (I7)")
        self.assertIn("idempotency_key", args)
        self.assertIn("hermes-orchestrator:", args["body"], "the reconciliation marker is in the body")
        rows = {r["node_id"]: r["kanban_task_id"] for r in self.conn.execute(
            "SELECT * FROM node_task_binding WHERE workflow_id = ?", (wid,)).fetchall()}
        self.assertEqual(rows.get("n1"), "t-9")
        self.assertEqual(self.claim(args["idempotency_key"])["state"], "done")
        self.assertEqual(self.attention(wid), [])
        created = self.events_of("orchestrator.task.created")
        self.assertEqual(len(created), 1)
        self.assertEqual(json.loads(created[0]["payload"])["assignee"], "coder")
        self.assertEqual(json.loads(created[0]["payload"])["board"], "default")

    def test_second_run_does_not_create_twice(self) -> None:
        wid = self.make_workflow()
        origin = Origin.ui(rpc="orchestrator.create_tasks", confirmed=True)
        actions.create_tasks(wid, origin=origin, assignees={"n1": "coder"})
        again = actions.create_tasks(wid, origin=origin, assignees={"n1": "coder"})
        self.assertFalse(again["ok"])
        self.assertIn("already bound", again["reason"])
        self.assertEqual(len(self.board.tool_args("kanban_create")), 1)

    def test_same_op_id_replays_instead_of_creating_again(self) -> None:
        wid = self.make_workflow()
        origin = Origin.ui(rpc="orchestrator.create_tasks", confirmed=True)
        actions.create_tasks(wid, origin=origin, assignees={"n1": "coder"}, op_id="op-fixed")
        self.delete_binding(wid, "n1")
        again = actions.create_tasks(wid, origin=origin, assignees={"n1": "coder"},
                                     op_id="op-fixed")
        self.assertEqual(len(self.board.tool_args("kanban_create")), 1,
                         "the replay must not reach the tool again")
        self.assertIn("replayed", again["skipped"][0]["reason"])

    def test_tool_refusal_raises_attention_with_the_host_reason(self) -> None:
        wid = self.make_workflow()
        self.board.replies["kanban_create"] = {"error": "assignee 'coder' has no profile"}
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
            assignees={"n1": "coder"})
        self.assertFalse(result["ok"])
        self.assertIn("no profile", result["reason"])
        items = self.attention(wid)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["state"], "open")
        self.assertIn("no profile", items[0]["observed_cause"])
        self.assertEqual(json.loads(items[0]["options"]), json.loads(items[0]["options"]))
        self.assertEqual(self.claim(self.board.tool_args("kanban_create")[0]["idempotency_key"])
                         ["state"], "failed")

    def test_unparseable_reply_is_a_failure_not_a_success(self) -> None:
        wid = self.make_workflow()
        self.board.replies["kanban_create"] = "board is locked, try later"
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
            assignees={"n1": "coder"})
        self.assertFalse(result["ok"])
        self.assertIn("not JSON", self.attention(wid)[0]["observed_cause"])
        self.assertEqual(self.conn.execute(
            "SELECT COUNT(*) FROM node_task_binding WHERE workflow_id = ?", (wid,)).fetchone()[0], 0)

    def test_unassigned_node_is_skipped_with_a_reason(self) -> None:
        plan = two_node_plan()
        wid = self.make_workflow(graph=plan)
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True), assignees={})
        self.assertFalse(result["ok"])
        self.assertIn("assignee", result["skipped"][0]["reason"])
        self.assertEqual(self.board.calls, [])

    def test_unknown_node_is_refused(self) -> None:
        wid = self.make_workflow()
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
            node_ids=["nope"], assignees={"nope": "coder"})
        self.assertFalse(result["ok"])
        self.assertIn("no node", result["reason"])
        self.assertEqual(self.board.calls, [])

    def test_unresolvable_board_refuses_before_any_write(self) -> None:
        wid = self.make_workflow(board=None)
        self.board.current = None
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
            assignees={"n1": "coder"})
        self.assertFalse(result["ok"])
        self.assertEqual(self.board.calls, [])
        self.assertIn("board", " ".join(result["gaps"]))


class TestPauseGate(ActionCase):

    def test_paused_workflow_creates_nothing(self) -> None:
        wid = self.make_workflow(status="running")
        self.pause(wid)
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
            assignees={"n1": "coder"})
        self.assertFalse(result["ok"])
        self.assertIn("paused", result["reason"])
        self.assertTrue(any("does not stop" in g for g in result["gaps"]),
                        "the answer states what pause does not stop")
        self.assertEqual(self.board.calls, [])

    def test_paused_workflow_refuses_handoffs(self) -> None:
        wid = self.make_workflow(status="running", bindings={"n1": "t-1"})
        self.pause(wid)
        result = actions.handoff(wid, origin=Origin.ui(rpc="orchestrator.handoff", confirmed=True),
                                 kind="comment", node_id="n1", body="please stop")
        self.assertFalse(result["ok"])
        self.assertEqual(self.board.calls, [])

    def test_agent_may_not_pause(self) -> None:
        wid = self.make_workflow(status="running")
        result = actions.set_pause(wid, origin=Origin.tool(tool="orchestrator_handoff"), paused=True,
                                   reason="agent says so")
        self.assertFalse(result["ok"])
        self.assertIn("human", result["reason"])
        self.assertEqual(store.get_workflow(self.conn, wid)["status"], "running")

    def test_pause_requires_reading_what_it_does_not_stop(self) -> None:
        wid = self.make_workflow(status="running")
        unconfirmed = actions.set_pause(wid, origin=Origin.ui(rpc="orchestrator.pause"), paused=True)
        self.assertFalse(unconfirmed["ok"])
        self.assertIn("user_understands_board_keeps_running", unconfirmed["reason"])
        confirmed = actions.set_pause(wid, origin=Origin.ui(rpc="orchestrator.pause",
                                                           confirmed=True),
                                      paused=True, reason="hold the next step")
        self.assertTrue(confirmed["ok"], confirmed["reason"])
        self.assertEqual(store.get_workflow(self.conn, wid)["status"], "paused")
        self.assertEqual(confirmed["effect"]["kanban_writes"], "none — this writes our workflow row "
                                                                "only")
        self.assertEqual(self.board.calls, [])
        self.assertEqual(len(self.events_of("orchestrator.control.paused")), 1)

    def test_resume_only_resumes_a_paused_workflow(self) -> None:
        wid = self.make_workflow(status="running")
        origin = Origin.ui(rpc="orchestrator.pause", confirmed=True)
        refused = actions.set_pause(wid, origin=origin, paused=False)
        self.assertFalse(refused["ok"])
        actions.set_pause(wid, origin=origin, paused=True)
        resumed = actions.set_pause(wid, origin=origin, paused=False, reason="carry on")
        self.assertTrue(resumed["ok"], resumed["reason"])
        self.assertEqual(store.get_workflow(self.conn, wid)["status"], "running")


class TestHandoff(ActionCase):

    def test_unbound_task_is_refused_without_a_policy_exception(self) -> None:
        wid = self.make_workflow(mode="autonomous")
        result = actions.handoff(wid, origin=Origin.tool(tool="orchestrator_handoff"),
                                 kind="comment", task_id="t-outsider", body="do this")
        self.assertFalse(result["ok"])
        self.assertIn("belongs to whoever created it", result["reason"])
        self.assertEqual(self.board.calls, [])
        self.assertEqual(self.decisions(wid), [],
                         "ownership is not a mode question: even autonomous refuses, and the audit "
                         "trail must not read as if a policy had granted it")

    def test_comment_handoff_pins_board_and_uses_verified_args(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        result = actions.handoff(wid, origin=Origin.ui(rpc="orchestrator.handoff", confirmed=True),
                                 kind="comment", node_id="n1", body="please use the test branch")
        self.assertTrue(result["ok"], result["reason"])
        tool, args = self.board.calls[0]
        self.assertEqual(tool, "kanban_comment")
        self.assertEqual(sorted(args), ["board", "body", "task_id"])
        self.assertEqual(args["task_id"], "t-1")
        self.assertEqual(args["board"], "default")
        self.assertEqual(len(self.events_of("orchestrator.handoff.comment")), 1)

    def test_manual_handoff_without_confirmation_refused(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        result = actions.handoff(wid, origin=Origin.ui(rpc="orchestrator.handoff"),
                                 kind="comment", node_id="n1", body="hello")
        self.assertFalse(result["ok"])
        self.assertIn("explicit_user_confirmation", result["reason"])
        self.assertEqual(self.board.calls, [])

    def test_empty_text_is_refused_before_the_policy_question(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        result = actions.handoff(wid, origin=Origin.ui(rpc="orchestrator.handoff", confirmed=True),
                                 kind="comment", node_id="n1", body="   ")
        self.assertFalse(result["ok"])
        self.assertEqual(self.decisions(wid), [], "nothing was asked of the policy: there was no text")

    def test_review_handoff_passes_reviewer_and_says_it_reassigns(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        self.board.default_reply = {"ok": True, "status": "review"}
        result = actions.handoff(wid, origin=Origin.ui(rpc="orchestrator.handoff", confirmed=True),
                                 kind="review", node_id="n1", summary="done, needs a look",
                                 reviewer="reviewer")
        self.assertTrue(result["ok"], result["reason"])
        args = self.board.tool_args("kanban_request_review")[0]
        self.assertEqual(args["reviewer"], "reviewer")
        self.assertTrue(any("reassigns" in g for g in result["gaps"]))

    def test_link_handoff_needs_both_endpoints_bound(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        refused = actions.handoff(wid, origin=Origin.ui(rpc="orchestrator.handoff", confirmed=True),
                                  kind="link", parent_node_id="n1", child_task_id="t-outsider")
        self.assertFalse(refused["ok"])
        self.assertEqual(self.board.calls, [])

    def test_refusal_raises_attention_quoting_the_host(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        self.board.replies["kanban_comment"] = {"error": "task is archived"}
        result = actions.handoff(wid, origin=Origin.ui(rpc="orchestrator.handoff", confirmed=True),
                                 kind="comment", node_id="n1", body="still relevant?")
        self.assertFalse(result["ok"])
        items = self.attention(wid)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["kanban_task_id"], "t-1")
        self.assertIn("archived", items[0]["observed_cause"])

    def test_unknown_kind_is_refused(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        result = actions.handoff(wid, origin=Origin.ui(rpc="orchestrator.handoff", confirmed=True),
                                 kind="archive", node_id="n1")
        self.assertFalse(result["ok"])
        self.assertIn("comment, link, review, unblock", result["reason"])


class TestAttentionReply(ActionCase):

    def open_item(self, wid: str, *, task_id="t-1", node_id="n1") -> int:
        def run(conn):
            return actions.open_attention(conn, workflow_id=wid, node_id=node_id,
                                          kanban_task_id=task_id, cause_class="review_requested",
                                          problem="the worker asked a question",
                                          observed_cause="which branch?", tried=[], options=[])
        return int(db.with_write(run)[0])

    def test_reply_lands_on_the_task_that_asked(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        item_id = self.open_item(wid)
        result = actions.reply_attention(item_id, origin=Origin.ui(rpc="orchestrator.attention_reply",
                                                                  confirmed=True),
                                         text="use branch feature/x")
        self.assertTrue(result["ok"], result["reason"])
        tool, args = self.board.calls[0]
        self.assertEqual(tool, "kanban_comment")
        self.assertEqual(args["task_id"], "t-1", "the reply is routed to the item's own task")
        self.assertIn("feature/x", args["body"])
        self.assertIn(f"attention item {item_id}", args["body"],
                         "the text is signed with what it answers, since the host owns the author identity")
        self.assertEqual(result["effect"]["session_id"], "sess-1",
                         "routing evidence is the session we read back, not a claimed deep link")
        self.assertEqual(self.attention(wid)[0]["state"], "resolved")
        self.assertEqual(len(self.events_of("attention.reply.sent")), 1)

    def test_same_reply_is_not_posted_twice(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        item_id = self.open_item(wid)
        origin = Origin.ui(rpc="orchestrator.attention_reply", confirmed=True)
        actions.reply_attention(item_id, origin=origin, text="use branch feature/x")
        again = actions.reply_attention(item_id, origin=origin, text="use branch feature/x")
        self.assertTrue(again["ok"])
        self.assertIn("not posted twice", again["reason"])
        self.assertEqual(len(self.board.tool_args("kanban_comment")), 1)

    def test_unrouted_item_stays_open_and_refuses(self) -> None:
        wid = self.make_workflow()
        item_id = self.open_item(wid, task_id=None, node_id=None)
        result = actions.reply_attention(item_id,
                                         origin=Origin.ui(rpc="orchestrator.attention_reply",
                                                          confirmed=True),
                                         text="an answer with nowhere to go")
        self.assertFalse(result["ok"])
        self.assertIn("routed_to_task", result["reason"])
        self.assertEqual(self.board.calls, [])
        self.assertEqual(self.attention(wid)[0]["state"], "open")

    def test_deleted_task_is_not_answered(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        item_id = self.open_item(wid, task_id="t-gone", node_id=None)
        result = actions.reply_attention(item_id,
                                         origin=Origin.ui(rpc="orchestrator.attention_reply",
                                                          confirmed=True),
                                         text="hello?")
        self.assertFalse(result["ok"])
        self.assertEqual(self.board.calls, [])
        self.assertIn("not on the board", " ".join(result["gaps"]))

    def test_empty_reply_changes_nothing(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        item_id = self.open_item(wid)
        result = actions.reply_attention(item_id,
                                         origin=Origin.ui(rpc="orchestrator.attention_reply",
                                                          confirmed=True), text="  ")
        self.assertFalse(result["ok"])
        self.assertEqual(self.attention(wid)[0]["state"], "open")

    def test_duplicate_open_items_are_not_spam_created(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})

        def run(conn):
            first = actions.open_attention(conn, workflow_id=wid, node_id="n1",
                                           kanban_task_id="t-1", cause_class="review_requested",
                                           problem="asked once", observed_cause="why?", tried=[],
                                           options=[])
            second = actions.open_attention(conn, workflow_id=wid, node_id="n1",
                                           kanban_task_id="t-1", cause_class="review_requested",
                                           problem="asked twice", observed_cause="why?", tried=[],
                                           options=[])
            return first, second
        (first_id, first_new), (second_id, second_new) = db.with_write(run)
        self.assertTrue(first_new)
        self.assertFalse(second_new)
        self.assertEqual(first_id, second_id)
        self.assertEqual(len(self.attention(wid)), 1)

    def test_agent_may_reply_inside_a_bound_workflow(self) -> None:
        wid = self.make_workflow(mode="autonomous", bindings={"n1": "t-1"})
        item_id = self.open_item(wid)
        result = actions.reply_attention(item_id, origin=Origin.tool(tool="orchestrator_handoff"),
                                         text="use branch feature/y")
        self.assertTrue(result["ok"], result["reason"])
        self.assertEqual(self.board.calls[0][0], "kanban_comment")
        self.assertEqual(self.attention(wid)[0]["state"], "resolved",
                         "an agent inside the bound workflow may answer the question it can see")


class TestDefineWorkflow(ActionCase):
    """The door that *creates* a workflow: our rows only, decided by policy, refused by the Validator.

    These cases exist because the shipped build could read a plan and mutate tasks but had no way at all
    to produce a workflow outside its own test suite (``REQUIREMENTS.md`` finding A1). The point of these
    tests is not that a row appears; it is the four things that make that row trustworthy: no Kanban
    write, one identity per key, a refusal that stores nothing, and an audit row on every path.
    """

    def plan(self, **overrides) -> dict:
        """An authored graph, in the loose shape a caller sends before it becomes typed nodes."""
        base = {"nodes": [{"id": "draft", "type": "task", "title": "Draft the outline",
                           "assignee": "coder"},
                          {"id": "end", "type": "terminal", "title": "Published"}],
                "edges": [{"source": "draft", "target": "end"}]}
        base.update(overrides)
        return base

    def grown_plan(self) -> dict:
        nodes = self.plan()["nodes"] + [{"id": "polish", "type": "task", "title": "Polish it",
                                        "assignee": "coder"}]
        edges = [{"source": "draft", "target": "polish"}, {"source": "polish", "target": "end"}]
        return self.plan(nodes=nodes, edges=edges)

    def test_a_definition_from_the_agent_door_writes_our_rows_and_no_kanban_task(self) -> None:
        result = actions.define_workflow(origin=Origin.tool(tool="orchestrator_define_workflow"),
                                         key="brief-a", graph=self.plan(), title="Brief A",
                                         board="default")
        self.assertTrue(result["ok"], result["reason"])
        self.assertEqual(self.board.calls, [], "storing a definition must not touch Kanban")
        self.assertEqual(result["revision"], 1)
        self.assertTrue(result["created_workflow"])
        detail = views.workflow_detail(result["workflow_id"])
        self.assertEqual(detail["board"], "default")
        self.assertEqual([n["id"] for n in detail["head_graph"]["nodes"]], ["draft", "end"])
        self.assertEqual(len(self.events_of("orchestrator.workflow.defined")), 1)
        row = self.decisions(result["workflow_id"])[0]
        self.assertEqual(row["action"], "edit_workflow_definition")
        self.assertEqual(row["allowed"], 1)

    def test_the_same_key_updates_that_workflow_and_a_new_key_makes_a_second_one(self) -> None:
        origin = Origin.ui(rpc="orchestrator.define_workflow", confirmed=True)
        first = actions.define_workflow(origin=origin, key="brief-a", graph=self.plan())
        second = actions.define_workflow(origin=origin, key="brief-a", graph=self.grown_plan())
        self.assertEqual(second["workflow_id"], first["workflow_id"],
                         "the key is the workflow's identity; a second call must not fork it")
        self.assertEqual(second["revision"], 2)
        other = actions.define_workflow(origin=origin, key="brief-b", graph=self.plan())
        self.assertNotEqual(other["workflow_id"], first["workflow_id"])
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM workflow").fetchone()[0], 2)

    def test_an_identical_graph_stores_no_second_revision(self) -> None:
        origin = Origin.tool(tool="orchestrator_define_workflow")
        first = actions.define_workflow(origin=origin, key="brief-a", graph=self.plan())
        again = actions.define_workflow(origin=origin, key="brief-a", graph=self.plan())
        self.assertTrue(again["ok"], again["reason"])
        self.assertTrue(again["unchanged"])
        self.assertEqual(again["revision"], first["revision"])
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM workflow_revision").fetchone()[0], 1)
        self.assertEqual(len(self.events_of("orchestrator.workflow.defined")), 1,
                         "an unchanged call must not add revision noise to the log we report from")

    def test_a_graph_the_validator_refuses_stores_nothing_and_says_which_rule(self) -> None:
        result = actions.define_workflow(origin=Origin.tool(tool="orchestrator_define_workflow"),
                                         key="brief-sink",
                                         graph={"nodes": [{"id": "a", "type": "task",
                                                           "title": "Nowhere to end"}],
                                                "edges": []})
        self.assertFalse(result["ok"])
        self.assertIn("V4", result["reason"])
        self.assertEqual(
            self.conn.execute("SELECT COUNT(*) FROM workflow WHERE key = ?",
                              ("brief-sink",)).fetchone()[0], 0,
            "a refused first draft must not leave an empty workflow the UI then shows")
        self.assertEqual(len(self.decisions(store.GLOBAL_POLICY)), 1,
                         "the attempt is audited even though nothing was stored (I5)")

    def test_a_malformed_graph_is_answered_before_policy_is_asked(self) -> None:
        result = actions.define_workflow(origin=Origin.tool(tool="orchestrator_define_workflow"),
                                         key="brief-x", graph={"nodes": [{"type": "task"}]})
        self.assertFalse(result["ok"])
        self.assertIn("id", result["reason"])
        self.assertEqual(self.decisions(store.GLOBAL_POLICY), [],
                         "no policy decision was reached, so there is nothing to audit")

    def test_unattended_refuses_a_definition_even_from_a_confirmed_click(self) -> None:
        db.with_write(lambda conn: store.set_policy(conn, store.GLOBAL_POLICY, mode="unattended",
                                                   actor="tester"))
        result = actions.define_workflow(
            origin=Origin.ui(rpc="orchestrator.define_workflow", confirmed=True),
            key="brief-a", graph=self.plan())
        self.assertFalse(result["ok"])
        self.assertIn("Unattended", result["reason"])
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM workflow").fetchone()[0], 0)
        self.assertEqual(self.decisions(store.GLOBAL_POLICY)[0]["allowed"], 0)
        self.assertEqual(self.board.calls, [])

    def test_a_definition_written_on_a_superseded_head_is_refused_and_audited(self) -> None:
        origin = Origin.ui(rpc="orchestrator.define_workflow", confirmed=True)
        actions.define_workflow(origin=origin, key="brief-a", graph=self.plan())
        second = actions.define_workflow(origin=origin, key="brief-a", graph=self.grown_plan())
        wid = second["workflow_id"]
        stale = actions.define_workflow(origin=origin, key="brief-a", graph=self.plan(),
                                        base_revision=1)
        self.assertFalse(stale["ok"])
        self.assertIn("changed", stale["reason"])
        self.assertEqual(store.get_workflow(self.conn, wid)["head_revision"]["revision"], 2,
                         "the loser of a concurrent edit must not overwrite (I1)")
        self.assertIn("stale_revision", str(self.decisions(wid)[-1]["context"]))

    def test_a_workflow_cannot_be_moved_to_another_board_by_redefining_it(self) -> None:
        origin = Origin.ui(rpc="orchestrator.define_workflow", confirmed=True)
        first = actions.define_workflow(origin=origin, key="brief-a", graph=self.plan(),
                                        board="default")
        moved = actions.define_workflow(origin=origin, key="brief-a", graph=self.plan(),
                                        board="other-board")
        self.assertFalse(moved["ok"])
        self.assertIn("pinned", moved["reason"])
        self.assertEqual(views.workflow_detail(first["workflow_id"])["board"], "default")

    def test_an_unknown_node_field_is_dropped_and_named_instead_of_stored(self) -> None:
        nodes = [{"id": "draft", "type": "task", "title": "Draft", "assignee": "coder",
                  "priority": "high", "sla_hours": 4},
                 {"id": "end", "type": "terminal", "title": "Published"}]
        result = actions.define_workflow(origin=Origin.tool(tool="orchestrator_define_workflow"),
                                         key="brief-a", graph=self.plan(nodes=nodes))
        self.assertTrue(result["ok"], result["reason"])
        joined = " ".join(result["gaps"])
        self.assertIn("priority", joined)
        self.assertIn("sla_hours", joined)
        stored = views.workflow_detail(result["workflow_id"])["head_graph"]["nodes"][0]
        self.assertNotIn("priority", stored, "a field the engine ignores must not look configured")
        self.assertNotIn("sla_hours", stored)


class TestImportBoard(ActionCase):

    def test_import_creates_no_kanban_write_and_binds_existing_tasks(self) -> None:
        self.board.links = {"t-1": ["t-2"]}
        result = actions.import_board(origin=Origin.ui(rpc="orchestrator.import_board",
                                                       confirmed=True))
        self.assertTrue(result["ok"], result["reason"])
        self.assertEqual(self.board.calls, [], "import writes nothing to Kanban")
        wid = result["workflow_id"]
        rows = {r["node_id"]: r["kanban_task_id"] for r in self.conn.execute(
            "SELECT * FROM node_task_binding WHERE workflow_id = ?", (wid,)).fetchall()}
        self.assertEqual(rows, {f"task-t-{i}": f"t-{i}" for i in (1, 2)})
        detail = views.workflow_detail(wid)
        titles = {n["id"]: n["type"] for n in detail["head_graph"]["nodes"]}
        self.assertEqual(titles.get("orchestrator-terminal"), "terminal")
        self.assertEqual(detail["board"], "default")
        self.assertEqual(len(self.events_of("orchestrator.board.imported")), 1)

    def test_empty_board_reports_instead_of_inventing_a_workflow(self) -> None:
        self.board.tasks = []
        result = actions.import_board(origin=Origin.ui(rpc="orchestrator.import_board"))
        self.assertFalse(result["ok"])
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM workflow").fetchone()[0], 0)

    def test_import_is_idempotent_on_the_board_key(self) -> None:
        origin = Origin.ui(rpc="orchestrator.import_board", confirmed=True)
        first = actions.import_board(origin=origin)
        second = actions.import_board(origin=origin)
        self.assertEqual(first["workflow_id"], second["workflow_id"])
        self.assertGreater(second["revision"], first["revision"])
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM workflow").fetchone()[0], 1)


class TestProbeMutationDoor(ActionCase):

    def test_unbound_handle_refuses(self) -> None:
        actions.clear_handles()
        probe = actions.probe_mutation_door()
        self.assertFalse(probe["ok"])
        self.assertEqual(probe["status"], "missing")
        self.assertEqual(self.board.calls, [])

    def test_read_only_probe_answers_ok(self) -> None:
        # ``_ok(**fields)`` in tools/kanban_tools.py:351 — a successful Kanban reply always
        # carries "ok": true, which is exactly what _call keys on.
        self.board.replies["kanban_list"] = {"ok": True, "tasks": [], "total": 0}
        probe = actions.probe_mutation_door()
        self.assertTrue(probe["ok"])
        self.assertEqual(self.board.calls[0][0], "kanban_list")
        self.assertEqual(self.board.calls[0][1], {"limit": 1})

    def test_refusal_is_reported_as_degraded(self) -> None:
        self.board.replies["kanban_list"] = {"error": "kanban board not initialised"}
        probe = actions.probe_mutation_door()
        self.assertFalse(probe["ok"])
        self.assertEqual(probe["status"], "degraded")


class TestStaleClaim(ActionCase):

    def test_a_crashed_claim_is_reclaimed_not_wedged(self) -> None:
        wid = self.make_workflow()
        origin = Origin.ui(rpc="orchestrator.create_tasks", confirmed=True)
        op = "op-stale"
        db.with_write(lambda conn: idempotency.begin(conn, op_id=op, caller="user",
                                                     request={"x": 1}))
        db.with_write(lambda conn: conn.execute(
            "UPDATE idempotency_key SET created_at = '2000-01-01T00:00:00+00:00' WHERE op_id = ?",
            (op,)))
        self.assertEqual(self.claim(op)["state"], "started")
        actions.create_tasks(wid, origin=origin, assignees={"n1": "coder"}, op_id=op)
        self.assertEqual(len(self.board.tool_args("kanban_create")), 1,
                         "a crash must not require editing the database to free the button")
        self.assertEqual(self.claim(f"{op}:n1")["state"], "done")


if __name__ == "__main__":
    unittest.main()
