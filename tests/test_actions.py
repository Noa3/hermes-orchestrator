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
from _support import ActionCase, FakeBoard, graph as make_graph, two_node_plan

from orchestrator import actions, db, events, idempotency, kanban_view, store, views
from orchestrator import policy as policy_mod
from orchestrator.actions import Origin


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
        claim = self.node_claim(wid, "n1")
        self.assertEqual(claim["state"], "done")
        self.assertNotEqual(args["idempotency_key"], claim["op_id"],
                            "the host key is per node, not per request, so a retry cannot fork a card")
        head = self.conn.execute("SELECT content_hash FROM workflow_revision WHERE workflow_id = ?"
                                 " ORDER BY revision DESC LIMIT 1", (wid,)).fetchone()["content_hash"]
        self.assertEqual(args["idempotency_key"], actions.kanban_create_key(wid, "n1", head))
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
        self.assertEqual(self.node_claim(wid, "n1")["state"], "failed")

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


    def test_a_board_the_host_never_created_is_refused_before_any_dispatch(self) -> None:
        """A plan may not be validated, assigned and then die on its very first card.

        Driving the real host write path showed the host refuses to open a board it never created
        ("create it with `hermes kanban boards create <slug>`"), while this verb handed the Validator
        `[board]` as the list of known boards — certifying the very value under check. The list now comes
        from the host, so a typo in the slug is refused here, naming the command that fixes it, instead of
        surfacing as a half-bound graph minutes later.
        """
        self.board.boards = ("default", "other")
        wid = self.make_workflow(board="typoed-board")
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
            assignees={"n1": "coder"})
        self.assertFalse(result["ok"])
        self.assertEqual([t for t, _a in self.board.calls], [],
                         "not one create may reach a board that does not exist")
        self.assertIn("typoed-board", result["reason"])
        self.assertIn("boards create", result["reason"])
        self.assertIn("V10", json.dumps(result))

    def test_an_unreadable_board_list_is_used_as_named_and_said(self) -> None:
        """Standalone has no board directory at all, so ignorance must not become a refusal.

        The difference matters: "we checked and it is wrong" stops the call, "we could not check" is
        reported in the gaps and the named board is used. A plugin that cannot find Hermes would otherwise
        be unable to do anything anywhere.
        """
        self.addCleanup(setattr, kanban_view, "list_boards", kanban_view.list_boards)
        kanban_view.list_boards = lambda: ([], ["hermes_cli.kanban_db not importable"])
        wid = self.make_workflow(board="wherever")
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
            assignees={"n1": "coder"})
        self.assertTrue(result["ok"], result["reason"])
        self.assertIn("not checked", " ".join(result["gaps"]))
        self.assertIn("kanban_create", [t for t, _a in self.board.calls])


    # --- parallel and sequential work ---------------------------------------

    DIAMOND = make_graph(
        [("start", "task", "Split the brief"),
         ("fan", "parallel", "Three at once"),
         ("a", "task", "Research vendors"),
         ("b", "task", "Research pricing"),
         ("c", "task", "Research risks"),
         ("join", "merge", "Bring it together"),
         ("write", "task", "Write the brief"),
         ("end", "terminal", "Done")],
        [("start", "fan"), ("fan", "a"), ("fan", "b"), ("fan", "c"),
         ("a", "join"), ("b", "join"), ("c", "join"), ("join", "write"), ("write", "end")])

    def _unique_ids(self) -> None:
        """Reply with a task id derived from the title, so parent lists can be read back."""
        self.board.replies["kanban_create"] = lambda args: {
            "ok": True, "task_id": "t-" + str(args["title"]).lower().replace(" ", "-")}

    def _diamond(self) -> str:
        """The fixture needs room for three parallel cards; the default limit is four in flight."""
        # The plan is stored and run under limits that allow three cards at once; the default of four in
        # flight is a policy choice, not something this test is arguing about.
        wide = {"limits": policy_mod.Limits(max_parallel_tasks=9)}
        wid = self.make_workflow(graph=self.DIAMOND, revision_kwargs=wide)
        db.with_write(lambda conn: store.set_policy(
            conn, wid, mode="manual", limits={"max_parallel_tasks": 9}, actor="tester"))
        return wid

    def test_a_task_after_a_merge_carries_every_branch_as_a_parent(self) -> None:
        """The point of a merge is that the next card waits for all of them.

        `kanban_create` gates a card on the ids it is handed, and a merge node is graph geometry, not a
        task — so reading *direct* incoming edges hands the host nothing and the card is born ready,
        dispatchable while its three branches are still running. The plan says sequential-after-parallel;
        the board has to agree.
        """
        self._unique_ids()
        wid = self._diamond()
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
            assignees={"start": "lead", "a": "coder", "b": "coder", "c": "coder",
                       "write": "writer"})
        self.assertTrue(result["ok"], result["reason"])
        by_title = {a["title"]: a for t, a in self.board.calls if t == "kanban_create"}
        self.assertEqual(by_title["Write the brief"]["parents"],
                         ["t-research-pricing", "t-research-risks", "t-research-vendors"])
        # Parallel siblings share the one upstream card, and the join itself creates no card.
        self.assertEqual(by_title["Research vendors"]["parents"], ["t-split-the-brief"])
        self.assertEqual(by_title["Research risks"]["parents"], ["t-split-the-brief"])
        self.assertNotIn("Bring it together", by_title, "a merge is not work")
        self.assertNotIn("Three at once", by_title, "a parallel node is not work")

    def test_a_task_behind_a_merge_is_not_created_while_a_branch_is_unbound(self) -> None:
        """Half a dependency is worse than none: it reads as gated and is not.

        Asked for the last card alone, the verb must refuse and name the *task* nodes still missing —
        naming `join` would be naming a node that will never have a task.
        """
        self._unique_ids()
        wid = self._diamond()
        result = actions.create_tasks(
            wid, origin=Origin.ui(rpc="orchestrator.create_tasks", confirmed=True),
            node_ids=["write"], assignees={"write": "writer"})
        self.assertFalse(result["ok"])
        self.assertEqual([t for t, _a in self.board.calls], [])
        reason = result["reason"] + " " + " ".join(
            str(s.get("reason", "")) for s in result.get("skipped", []))
        for branch in ("a", "b", "c"):
            self.assertIn(branch, reason)
        self.assertNotIn("'join'", reason, "the refusal must name real task nodes, not the merge")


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

    def test_resuming_a_plan_that_never_created_a_card_does_not_claim_it_is_running(self) -> None:
        """The old resume said `running` whenever a head revision existed.

        Define a workflow, pause it, resume it: three clicks, and the list announced a workflow with work
        in progress over zero cards. Resuming now puts back what the pause took away.
        """
        wid = self.make_workflow()  # draft, validated, never started
        origin = Origin.ui(rpc="orchestrator.pause", confirmed=True)
        actions.set_pause(wid, origin=origin, paused=True)
        resumed = actions.set_pause(wid, origin=origin, paused=False)
        self.assertEqual("draft", store.get_workflow(self.conn, wid)["status"],
                         "a workflow that created nothing is not running")
        self.assertIn("draft", resumed["reason"])

    def test_resume_restores_the_status_the_pause_recorded(self) -> None:
        """Pause over a blocked workflow and resume it: it is still blocked, not suddenly running."""
        wid = self.make_workflow(status="blocked", bindings={"n1": "t-1"})
        origin = Origin.ui(rpc="orchestrator.pause", confirmed=True)
        actions.set_pause(wid, origin=origin, paused=True)
        actions.set_pause(wid, origin=origin, paused=False)
        self.assertEqual("blocked", store.get_workflow(self.conn, wid)["status"])

    def test_resume_without_a_pause_record_says_how_it_decided(self) -> None:
        """Workflows paused before this existed have nothing to restore from, so the fallback is shown."""
        for bindings, expected in (({"n1": "t-1"}, "running"), ({}, "draft")):
            with self.subTest(cards=bool(bindings)):
                # A second workflow needs a fresh key, which make_workflow derives from the test id.
                wid = self.make_workflow(bindings=bindings, key=f"wf-{self.id()}-{expected}")
                self.pause(wid)  # writes the status directly: no orchestrator.control.paused event
                out = actions.set_pause(wid, origin=Origin.ui(rpc="orchestrator.pause",
                                                              confirmed=True), paused=False)
                self.assertEqual(expected, out["effect"]["status"])
                self.assertIn("no readable pause record", str(out["effect"]))


class TestEmergencyStop(ActionCase):
    """One click stops our delegating for every open plan, and the way back resumes only what it stopped."""

    def test_stop_all_pauses_every_open_plan_and_leaves_finished_ones_alone(self) -> None:
        running = self.make_workflow(key="stop-1", status="running")
        draft = self.make_workflow(key="stop-2", status="draft")
        done = self.make_workflow(key="stop-3", status="completed")
        ui = Origin.ui(rpc="orchestrator.pause_all", confirmed=True)
        out = actions.pause_all(origin=ui, paused=True)
        self.assertTrue(out["ok"], out["reason"])
        self.assertEqual(sorted(c["workflow_id"] for c in out["effect"]["changed"]), sorted([running, draft]))
        for wid in (running, draft):
            self.assertEqual(store.get_workflow(self.conn, wid)["status"], "paused")
        self.assertEqual(store.get_workflow(self.conn, done)["status"], "completed")
        self.assertEqual(self.board.calls, [])
        self.assertIn(actions.PAUSE_SCOPE, out["gaps"])

    def test_a_finished_plan_cannot_be_paused_because_that_would_reopen_it(self) -> None:
        ui = Origin.ui(rpc="orchestrator.pause", confirmed=True)
        for n, status in enumerate(("completed", "abandoned")):
            wid = self.make_workflow(key=f"closed-{n}", status=status)
            out = actions.set_pause(wid, origin=ui, paused=True)
            self.assertFalse(out["ok"], status)
            self.assertIn(status, out["reason"])
            self.assertEqual(store.get_workflow(self.conn, wid)["status"], status, "still finished, not reopened")

    def test_resume_all_resumes_only_what_the_stop_paused_and_restores_each_status(self) -> None:
        running = self.make_workflow(key="stop-4", status="running")
        draft = self.make_workflow(key="stop-5", status="draft")
        own = self.make_workflow(key="stop-6", status="running")
        ui = Origin.ui(rpc="orchestrator.pause_all", confirmed=True)
        # A plan the person had paused on purpose before the emergency stays paused after it.
        self.assertTrue(actions.set_pause(own, origin=ui, paused=True, reason="waiting for the customer")["ok"])
        actions.pause_all(origin=ui, paused=True)
        out = actions.pause_all(origin=ui, paused=False)
        self.assertTrue(out["ok"], out["reason"])
        self.assertEqual(sorted(c["workflow_id"] for c in out["effect"]["changed"]), sorted([running, draft]))
        self.assertEqual(store.get_workflow(self.conn, running)["status"], "running")
        self.assertEqual(store.get_workflow(self.conn, draft)["status"], "draft")
        self.assertEqual(store.get_workflow(self.conn, own)["status"], "paused")

    def test_the_stop_needs_a_confirmation_and_says_when_there_is_nothing_to_do(self) -> None:
        wid = self.make_workflow(key="stop-7", status="running")
        refused = actions.pause_all(origin=Origin.ui(rpc="orchestrator.pause_all"), paused=True)
        self.assertFalse(refused["ok"])
        self.assertEqual(store.get_workflow(self.conn, wid)["status"], "running")
        ui = Origin.ui(rpc="orchestrator.pause_all", confirmed=True)
        self.assertFalse(actions.pause_all(origin=ui, paused=False)["ok"])  # nothing the stop paused
        actions.pause_all(origin=ui, paused=True)
        again = actions.pause_all(origin=ui, paused=True)
        self.assertFalse(again["ok"])
        self.assertIn("nothing", again["reason"])

    def test_status_says_how_many_plans_are_open_and_how_many_the_stop_holds(self) -> None:
        self.make_workflow(key="stop-8", status="running")
        self.make_workflow(key="stop-9", status="completed")
        self.assertEqual(views.status()["emergency"], {"open": 1, "held_by_stop": 0})
        actions.pause_all(origin=Origin.ui(rpc="orchestrator.pause_all", confirmed=True), paused=True)
        self.assertEqual(views.status()["emergency"], {"open": 0, "held_by_stop": 1})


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

    def test_a_refused_handoff_is_logged_as_a_failure(self) -> None:
        """The refusal has to be readable in the *type*, not only in the reason string.

        Discovered by driving the real host: `kanban_request_review` refuses a reviewer that is not an
        installed profile and refuses a review on a card whose parents are open, so refused reviews are
        normal traffic — and each one used to log the same row type as a handover that worked.
        """
        self.board.replies["kanban_comment"] = {"error": "task t-1 is archived; cannot comment"}
        wid = self.make_workflow(bindings={"n1": "t-1"})
        result = actions.handoff(wid, origin=Origin.ui(rpc="orchestrator.handoff", confirmed=True),
                                 kind="comment", node_id="n1", body="here is the result")
        self.assertFalse(result["ok"])
        self.assertIn("archived", result["reason"])
        self.assertEqual(len(self.events_of("orchestrator.handoff.comment.failed")), 1)
        self.assertEqual(self.events_of("orchestrator.handoff.comment")[0]["type"],
                         "orchestrator.handoff.comment.failed",
                         "the refusal must not also read as a successful handoff")
        self.assertEqual(len(self.attention(wid)), 1, "a refused write still needs the Needs Attention row")
        self.assertEqual(self.attention(wid)[0]["cause_class"], "handoff_failed:comment")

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

    def test_a_failed_reply_is_logged_as_a_failure_and_still_returns(self) -> None:
        """The refusal branch of the reply path has its own code, so it needs its own test.

        It matters more than it looks: this branch builds the same event dict as the success branch, and
        an edit that changes the type there lands in a path no test entered — which is how a handoff fix
        once ended up writing `orchestrator.handoff....failed` into the reply path, referencing a variable
        that does not exist there.
        """
        self.board.replies["kanban_comment"] = {"error": "task t-1 is archived; cannot comment"}
        wid = self.make_workflow(bindings={"n1": "t-1"})
        item_id = self.open_item(wid)
        result = actions.reply_attention(item_id, origin=Origin.ui(rpc="orchestrator.attention_reply",
                                                                  confirmed=True),
                                         text="use branch feature/x")
        self.assertFalse(result["ok"])
        self.assertIn("archived", result["reason"])
        self.assertEqual(len(self.events_of("attention.reply.failed")), 1)
        self.assertEqual(self.events_of("attention.reply")[0]["type"], "attention.reply.failed")
        self.assertEqual(self.attention(wid)[0]["state"], "open",
                         "a reply that never landed leaves the item open")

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



class TestAHandoffIsAnIntentNotAText(ActionCase):
    """A person who unblocks a card, asks for a review or sends the same instruction a second time means it a second
    time. The ledger keyed a handoff by its content only, so every repeat was answered "this identical handoff was
    already performed" and nothing reached the board — a card blocked again could never be unblocked from the page.
    A repeat now gets the next generation of the key (like retry_step); a claim still in flight keeps its key, so a
    double submit is refused and a dead attempt is recovered exactly as before (TestCommentAfterACrash)."""

    UI = Origin.ui(rpc="orchestrator.handoff", confirmed=True)

    def test_a_card_blocked_again_can_be_unblocked_again(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        first = actions.handoff(wid, origin=self.UI, kind="unblock", node_id="n1")
        second = actions.handoff(wid, origin=self.UI, kind="unblock", node_id="n1")
        self.assertTrue(first["ok"] and second["ok"], (first["reason"], second["reason"]))
        self.assertEqual(len(self.board.tool_args("kanban_unblock")), 2, second["reason"])
        self.assertNotIn("already performed", second["reason"])

    def test_the_same_instruction_sent_again_is_posted_again(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        for _ in range(3):
            out = actions.handoff(wid, origin=self.UI, kind="comment", node_id="n1", body="please continue")
            self.assertTrue(out["ok"], out["reason"])
        self.assertEqual(len(self.board.tool_args("kanban_comment")), 3)
        self.assertEqual(len(self.events_of("orchestrator.handoff.comment")), 3)

    def test_a_second_review_request_with_the_same_summary_is_written(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        self.board.default_reply = {"ok": True, "status": "review"}
        for _ in range(2):
            actions.handoff(wid, origin=self.UI, kind="review", node_id="n1", summary="please look again")
        self.assertEqual(len(self.board.tool_args("kanban_request_review")), 2)

    def test_a_handoff_still_in_flight_is_not_sent_twice(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        actions.handoff(wid, origin=self.UI, kind="comment", node_id="n1", body="please continue")
        # The next generation's claim taken and not yet answered: a double submit of the same click.
        actions_mod_claims = self.conn.execute("SELECT op_id FROM idempotency_key").fetchall()
        self.assertEqual(len(actions_mod_claims), 1)
        db.with_write(lambda conn: conn.execute(
            "UPDATE idempotency_key SET state = 'started', result = NULL, completed_at = NULL, created_at = ?",
            (actions.model.utc_now(),)))
        again = actions.handoff(wid, origin=self.UI, kind="comment", node_id="n1", body="please continue")
        self.assertFalse(again["ok"], again["reason"])
        self.assertEqual(len(self.board.tool_args("kanban_comment")), 1, "a claim in flight must not be posted twice")

class TestCommentAfterACrash(ActionCase):
    """A comment is the one write the host cannot dedupe: ``kanban_db.add_comment`` has no key.

    The state under test is what a process leaves when it dies after the comment landed and before our
    record of it: the claim still ``started``, older than ``STALE_CLAIM_S``. Reclaiming it must not post the
    same instruction to the worker twice — the board is asked first (``kanban_view.comment_present``), and
    only a comment that is not there is posted. An unreadable board posts nothing.
    """

    STALE = "2026-01-01T00:00:00+00:00"

    def crash_after_posting(self) -> None:
        """Turn the settled claim back into the one a dead process leaves behind."""
        db.with_write(lambda conn: conn.execute(
            "UPDATE idempotency_key SET state = 'started', result = NULL, completed_at = NULL, created_at = ?"
            " WHERE state = 'done'", (self.STALE,)))

    def comment(self, wid: str, body: str = "please use the test branch") -> dict:
        return actions.handoff(wid, origin=Origin.ui(rpc="orchestrator.handoff", confirmed=True),
                               kind="comment", node_id="n1", body=body)

    def test_a_comment_the_dead_attempt_posted_is_recorded_not_posted_again(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        self.comment(wid)
        self.crash_after_posting()

        again = self.comment(wid)

        self.assertTrue(again["ok"], again["reason"])
        self.assertEqual(len(self.board.tool_args("kanban_comment")), 1, "the same comment was posted twice")
        self.assertEqual(len(self.board.comments), 1)
        self.assertTrue(any("already posted" in g for g in again["gaps"]), again["gaps"])
        self.assertEqual(self.conn.execute("SELECT state FROM idempotency_key").fetchone()["state"], "done")

    def test_a_comment_that_never_landed_is_posted_once(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        self.comment(wid)
        self.crash_after_posting()
        self.board.comments.clear()  # the dead attempt never reached the host

        again = self.comment(wid)

        self.assertTrue(again["ok"], again["reason"])
        self.assertEqual(len(self.board.tool_args("kanban_comment")), 2)
        self.assertEqual(len(self.board.comments), 1)
        self.assertTrue(any("posted now" in g for g in again["gaps"]), again["gaps"])

    def test_an_unreadable_board_posts_nothing_and_keeps_the_question_open(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        self.comment(wid)
        self.crash_after_posting()
        self.board.comments_readable = False

        again = self.comment(wid)

        self.assertFalse(again["ok"])
        self.assertIn("could not be read", again["reason"])
        self.assertEqual(len(self.board.tool_args("kanban_comment")), 1)
        claim = self.conn.execute("SELECT state, created_at FROM idempotency_key").fetchone()
        self.assertEqual((claim["state"], claim["created_at"]), ("started", self.STALE),
                         "the claim must stay as the crash left it, so the next try asks the board again")

        self.board.comments_readable = True
        later = self.comment(wid)
        self.assertTrue(later["ok"], later["reason"])
        self.assertEqual(len(self.board.tool_args("kanban_comment")), 1, "still only the one comment")

    def test_an_attention_reply_has_the_same_protection(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})
        item_id = int(db.with_write(lambda conn: actions.open_attention(
            conn, workflow_id=wid, node_id="n1", kanban_task_id="t-1", cause_class="review_requested",
            problem="the worker asked a question", observed_cause="which branch?", tried=[], options=[]))[0])
        origin = Origin.ui(rpc="orchestrator.attention_reply", confirmed=True)
        actions.reply_attention(item_id, origin=origin, text="use branch feature/x")
        db.with_write(lambda conn: conn.execute("UPDATE attention SET state = 'open' WHERE id = ?", (item_id,)))
        self.crash_after_posting()

        again = actions.reply_attention(item_id, origin=origin, text="use branch feature/x")

        self.assertTrue(again["ok"], again["reason"])
        self.assertEqual(len(self.board.tool_args("kanban_comment")), 1, "the reply was posted twice")
        self.assertEqual(self.attention(wid)[0]["state"], "resolved")

    def test_an_ordinary_post_is_not_questioned(self) -> None:
        # Only a reclaimed claim (a dead earlier attempt) is checked against the board; a first post is not.
        self.assertIsNone(actions._comment_after_crash({"ok": True, "replay": None}, op="x", task_id="t-1",
                                                       body="b", board="default"))


class TestOneAnswerToWhoMayBeAssigned(ActionCase):
    """V6 must give the same answer at every door that validates.

    A Kanban assignee is a profile the host's dispatcher starts, so the host's profile list is the
    authority. Seen live (0.5.2): define_workflow accepted an assignee that is a profile but has never had
    a card on this board, while validate_revision — reading the board alone — refused the same stored
    revision with V6. On a fresh board that board-only answer refuses every assignee there is.
    """

    def setUp(self) -> None:
        super().setUp()
        from orchestrator import registry as registry_mod
        self.board.assignees = ["runa"]  # the only name the board has seen
        original = registry_mod.profile_agents
        registry_mod.profile_agents = lambda: {
            "agents": [{"name": "alpha", "gateway_running": False, "model": "m"},
                       {"name": "runa", "gateway_running": False, "model": "m"}],
            "source": "test: the host's profile list", "gaps": []}
        self.addCleanup(setattr, registry_mod, "profile_agents", original)

    def define(self, assignee: str) -> dict:
        g = make_graph((("n1", "task", "Write the notes"), ("end", "terminal", "Done")), (("n1", "end"),)).to_dict()
        g["nodes"][0]["assignee"] = assignee
        return actions.define_workflow(origin=Origin.ui(rpc="define_workflow", confirmed=True),
                                       key=f"k-{assignee}", graph=g, board="default")

    def v6(self, report: dict) -> list:
        return [e for e in report.get("errors", []) if (e.get("rule") if isinstance(e, dict) else None) == "V6"]

    def test_a_profile_never_seen_on_the_board_passes_validate_revision_too(self) -> None:
        stored = self.define("alpha")
        self.assertTrue(stored["ok"], stored.get("reason"))
        report = views.validate_head(stored["workflow_id"])
        self.assertEqual(self.v6(report), [], "validate_revision refused a profile define_workflow accepted")
        self.assertTrue(report["ok"], report.get("errors"))

    def test_a_name_that_is_no_profile_and_never_on_the_board_is_still_refused(self) -> None:
        stored = self.define("ghost")
        wid = stored.get("workflow_id")
        if wid:  # stored with findings or refused outright — either way V6 must name it
            self.assertNotEqual(self.v6(views.validate_head(wid)), [])
        else:
            self.assertIn("V6", json.dumps(stored))

    def test_the_dry_run_agrees(self) -> None:
        from orchestrator import dryrun
        stored = self.define("alpha")
        preview = dryrun.simulate(stored["workflow_id"])
        self.assertNotIn("unknown_assignee", json.dumps(preview.get("risks", [])))


class TestReadsFollowTheBoard(ActionCase):
    """What the tab shows and what "complete" decides must follow the board, not the last sweep.

    Seen live (0.5.3, tools/live_run.py): a real card went ready -> running -> done, the work was on disk,
    and our reads still said nothing had happened — the projection is written only by an applying sweep
    (the opt-in advisor job, or a confirmed click), and the dispatcher and worker run in other profiles, so
    our Kanban hooks never fire. `workflow_complete` then reported the finished card as never read.
    """

    def setUp(self) -> None:
        super().setUp()
        self.board.tasks[0]["status"] = "done"  # t-1, bound to n1 below; no sweep has run
        self.wid = self.make_workflow(bindings={"n1": "t-1"})

    def _row(self, payload: dict) -> dict:
        return next(w for w in payload["workflows"] if w["workflow_id"] == self.wid)

    def test_status_progress_counts_a_card_the_board_shows_done(self) -> None:
        row = self._row(views.status(self.wid))
        self.assertEqual(row["progress"]["done"], 1, row["progress"])
        self.assertTrue(row["progress"]["all_done"], row["progress"])
        self.assertIn("board read", row["progress"]["basis"])

    def test_the_detail_graph_shows_the_card_done(self) -> None:
        states = {p["node_id"]: p["derived_state"] for p in views.workflow_detail(self.wid)["projection"]}
        self.assertEqual(states.get("n1"), "done", states)

    def test_reads_write_nothing(self) -> None:
        views.status(self.wid)
        views.workflow_detail(self.wid)
        stored = self.conn.execute("SELECT COUNT(*) AS n FROM projection").fetchone()["n"]
        self.assertEqual(stored, 0, "a GET must not write the projection")

    def test_complete_reads_the_board_before_deciding(self) -> None:
        out = actions.complete_workflow(origin=Origin.ui(rpc="workflow_complete", confirmed=True),
                                        workflow_id=self.wid)
        self.assertTrue(out["ok"], out.get("reason"))
        self.assertEqual(out["effect"]["never_read"], [], out["effect"])
        self.assertEqual(out["effect"]["open_cards"], [], out["effect"])
        recorded = self.conn.execute("SELECT derived_state FROM projection WHERE workflow_id = ? AND"
                                     " node_id = 'n1'", (self.wid,)).fetchone()
        self.assertEqual(recorded["derived_state"], "done", "the confirmed completion records what it read")

    def test_an_unreadable_board_keeps_the_stored_state_and_says_so(self) -> None:
        original = kanban_view.tasks_snapshot
        kanban_view.tasks_snapshot = lambda ids, board=None: {"tasks": {}, "found": [], "missing": list(ids),
                                                              "read_at": "now", "gaps": ["database is locked"]}
        self.addCleanup(setattr, kanban_view, "tasks_snapshot", original)
        row = self._row(views.status(self.wid))
        self.assertEqual(row["progress"]["done"], 0)
        self.assertNotIn("board read at", row["progress"]["basis"])
        out = actions.complete_workflow(origin=Origin.ui(rpc="workflow_complete", confirmed=True),
                                        workflow_id=self.wid)
        self.assertEqual([c["node_id"] for c in out["effect"]["never_read"]], ["n1"],
                         "an unreadable board must not turn into 'nothing outstanding'")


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

    def test_the_preview_shows_what_the_import_stores_and_judges_it_for_the_person_who_clicks(self) -> None:
        # Seen in the pane: the preview reported V4 (no terminal) and V12 ("unknown caller 'import-preview':
        # denied") and told the person a plan that cannot start would be stored — while the import itself adds
        # the terminal node and runs as the user, whom manual mode allows. Same graph, same caller, same verdict.
        self.board.links = {"t-1": ["t-2"]}
        preview = views.board_view(limit=200)["import_preview"]
        errors = {f["rule"]: f["message"] for f in preview["validation"]["errors"]}
        self.assertNotIn("V12", errors, errors)
        self.assertNotIn("V4", errors, errors)
        self.assertEqual(errors, {})
        result = actions.import_board(origin=Origin.ui(rpc="orchestrator.import_board", confirmed=True))
        self.assertTrue(result["ok"], result["reason"])
        stored = views.workflow_detail(result["workflow_id"])["head_graph"]
        self.assertEqual(sorted(n["id"] for n in preview["nodes"]), sorted(n["id"] for n in stored["nodes"]))
        self.assertEqual(sorted((e["source"], e["target"]) for e in preview["edges"]),
                         sorted((e["source"], e["target"]) for e in stored["edges"]))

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
        # The host's real kanban_list reply (tools/kanban_tools.py `_handle_list`, 725-752): a task page
        # with NO "ok" key — unlike the write tools, which answer through `_ok(**fields)`. A probe keyed on
        # "ok" read this working door as "refused without giving a reason" (seen live, 0.5.2).
        self.board.replies["kanban_list"] = {"tasks": [], "count": 0, "limit": 1, "truncated": False,
                                             "next_limit": None, "promoted": 0}
        probe = actions.probe_mutation_door()
        self.assertTrue(probe["ok"], probe)
        self.assertEqual(self.board.calls[0][0], "kanban_list")
        self.assertEqual(self.board.calls[0][1], {"limit": 1})

    def test_a_page_with_an_error_is_still_a_refusal(self) -> None:
        self.board.replies["kanban_list"] = {"error": "limit must be >= 1"}
        self.assertFalse(actions.probe_mutation_door()["ok"])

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


class TestAssignAgent(ActionCase):
    """Who works which node, chosen by a person, and what that choice is allowed to do.

    The distinction the whole class rests on: a *choice* is not a *graph edit*. Storing it as its own row
    is what lets `create_tasks` honour it as evidence of a human decision (invariant I5), what keeps the
    plan's content hash about the plan, and what makes "this choice was about revision 3" a question the
    database can answer. And because Hermes fixes an assignee at task creation with no re-assign tool, the
    choice must never pretend to reach a task that already exists (invariant I2).
    """

    def choose(self, wid: str, node_id: str = "n1", who: str = "coder", *,
               origin=None):
        return actions.assign_agent(origin=origin or Origin.ui(rpc="orchestrator.assign_agent",
                                                              confirmed=True),
                                    workflow_id=wid, node_id=node_id, assignee=who)

    def active(self, wid: str, node_id: str = "n1") -> dict | None:
        row = self.conn.execute(
            "SELECT * FROM assignment_choice WHERE workflow_id = ? AND node_id = ? AND state = 'active'",
            (wid, node_id)).fetchone()
        return dict(row) if row else None

    def test_a_persons_choice_is_recorded_and_nothing_else_moves(self) -> None:
        wid = self.make_workflow()
        out = self.choose(wid)
        self.assertTrue(out["ok"], out["reason"])
        self.assertEqual(out["assignment"]["assignee"], "coder")
        self.assertEqual(out["assignment"]["revision"], 1)
        self.assertEqual(out["effect"]["kanban_writes"], "none — a choice is our row")
        self.assertEqual(self.board.calls, [], "choosing an agent is not a Kanban write")
        row = self.active(wid)
        self.assertEqual((row["assignee"], row["door"], row["state"]), ("coder", "ui", "active"))
        self.assertEqual(self.events_of("orchestrator.agent.assigned")[0]["workflow_id"], wid)
        deciding = [d for d in self.decisions(wid) if d["action"] == "assign_agent"]
        self.assertEqual([(d["allowed"]) for d in deciding], [1])

    def test_an_agent_door_cannot_choose_the_agent(self) -> None:
        """Manual's requirement is `user_choice`, and a model typing a name is not a person being asked."""
        wid = self.make_workflow()
        out = self.choose(wid, origin=Origin.tool(tool="orchestrator_assign_agent"))
        self.assertFalse(out["ok"])
        self.assertIn("user_choice", out["reason"])
        self.assertIsNone(self.active(wid), "a refused choice must not be stored as a decision")
        deciding = [d for d in self.decisions(wid) if d["action"] == "assign_agent"]
        # The row is the policy table's answer, and the table genuinely allows this in Manual — a person
        # picking is fine. What refused the call is the requirement `user_choice` met only by the page's
        # door, which is recorded next to it together with `door: tool`, so the row reads as a refusal
        # without inventing a second, contradicting "allowed = 0" row for the same question.
        self.assertEqual(deciding[0]["allowed"], 1)
        self.assertIn("user_choice", deciding[0]["context"])
        self.assertIn('"door":"tool"', deciding[0]["context"])

    def test_unattended_may_only_pick_whom_the_probe_confirms(self) -> None:
        """Not a rule I invented: these are the two branches of the § 10 row for `assign_agent`."""
        wid = self.make_workflow(mode="unattended")
        self.assertTrue(self.choose(wid)["ok"], "the probe says coder exists on this board")
        refused = self.choose(wid, who="someone-never-seen")
        self.assertFalse(refused["ok"])
        self.assertIn("capabilit", refused["reason"])
        self.assertEqual(self.active(wid)["assignee"], "coder", "the refusal changed nothing")

    def test_a_node_that_already_has_a_task_cannot_be_reassigned(self) -> None:
        """The refusal a reviewer looks for. The host has no re-assign tool, so a plan-only change here
        would manufacture the drift the Reconciler exists to report."""
        wid = self.make_workflow(bindings={"n1": "t-1"})
        out = self.choose(wid)
        self.assertFalse(out["ok"])
        self.assertIn("t-1", out["error"])
        self.assertIn("re-assign", out["error"])
        self.assertIsNone(self.active(wid))
        self.assertEqual(self.board.calls, [], "we do not go and edit the task either")

    def test_a_control_node_has_nobody_to_assign(self) -> None:
        wid = self.make_workflow()
        out = self.choose(wid, node_id="end")
        self.assertFalse(out["ok"])
        self.assertIn("terminal", out["error"])
        self.assertIn("V4", actions.assign_agent.__doc__ or "")

    def test_a_choice_made_on_revision_1_is_not_applied_to_revision_2(self) -> None:
        """The person looked at revision 1; the plan moved to 2 before the click arrived. The choice was about
        a plan that no longer is the head — it is refused, and nothing is recorded."""
        wid = self.make_workflow()
        db.with_write(lambda conn: store.put_revision(conn, wid, make_graph(
            (("n1", "task", "Do the thing, edited"), ("end", "terminal", "Done")), (("n1", "end"),)),
            base_revision=1, actor="someone else"))
        out = actions.assign_agent(origin=Origin.ui(rpc="orchestrator.assign_agent", confirmed=True),
                                   workflow_id=wid, node_id="n1", assignee="coder", expected_revision=1)
        self.assertFalse(out["ok"])
        self.assertIn("revision 2", out["error"])
        self.assertIsNone(self.active(wid))

    def test_the_plan_changing_between_the_checks_and_the_write_is_caught_in_the_write(self) -> None:
        """Time of check, time of use: the head moves after every check passed and before the row is written
        (another process, between our two transactions). The write re-reads the head and refuses."""
        wid = self.make_workflow()
        real = actions.registry_mod.assignee_probe

        def probe_then_someone_edits(**kw):
            db.with_write(lambda conn: store.put_revision(conn, wid, make_graph(
                (("n1", "task", "Do the thing, edited"), ("end", "terminal", "Done")), (("n1", "end"),)),
                base_revision=1, actor="other"))
            return real(**kw)

        actions.registry_mod.assignee_probe = probe_then_someone_edits
        self.addCleanup(setattr, actions.registry_mod, "assignee_probe", real)
        out = self.choose(wid)
        self.assertFalse(out["ok"], out)
        self.assertIn("changed", out["error"])
        self.assertIsNone(self.active(wid), "nothing recorded against a revision nobody checked")

    def test_a_node_bound_between_the_checks_and_the_write_is_not_reassigned(self) -> None:
        wid = self.make_workflow()
        real = actions.registry_mod.assignee_probe

        def probe_then_bound(**kw):
            db.with_write(lambda conn: conn.execute(
                "INSERT INTO node_task_binding (workflow_id, node_id, kanban_task_id, board, op_id, bound_at)"
                " VALUES (?, 'n1', 't-77', 'default', 'other', 'now')", (wid,)))
            return real(**kw)

        actions.registry_mod.assignee_probe = probe_then_bound
        self.addCleanup(setattr, actions.registry_mod, "assignee_probe", real)
        out = self.choose(wid)
        self.assertFalse(out["ok"], out)
        self.assertIn("t-77", out["error"])
        self.assertIsNone(self.active(wid))

    def test_an_unknown_node_answers_with_the_nodes_that_exist(self) -> None:
        wid = self.make_workflow()
        out = self.choose(wid, node_id="nope")
        self.assertFalse(out["ok"])
        for known in ("n1", "end"):
            self.assertIn(known, out["error"])

    def test_a_second_choice_supersedes_the_first_and_both_stay_readable(self) -> None:
        wid = self.make_workflow()
        self.board.assignees = ["coder", "reviewer"]
        self.assertTrue(self.choose(wid)["ok"])
        again = self.choose(wid, who="reviewer")
        self.assertTrue(again["ok"], again["reason"])
        self.assertEqual(again["assignment"]["replaces"], "coder")
        self.assertEqual(self.active(wid)["assignee"], "reviewer")
        past = self.conn.execute(
            "SELECT assignee, state FROM assignment_choice WHERE workflow_id = ? AND state = 'superseded'",
            (wid,)).fetchall()
        self.assertEqual([dict(r)["assignee"] for r in past], ["coder"])

    def test_the_next_create_tasks_treats_the_choice_as_the_persons_pick(self) -> None:
        """The point of storing it: the human chooses once instead of being asked again at creation.

        `create_tasks` normally needs the assignee named in its own arguments to satisfy `user_choice`;
        a live choice from the assignment door is the same evidence, and the audit row says which one it
        used.
        """
        wid = self.make_workflow()
        self.assertTrue(self.choose(wid)["ok"])
        out = actions.create_tasks(wid, origin=Origin.ui(rpc="orchestrator.create_tasks",
                                                         confirmed=True))
        self.assertTrue(out["ok"], out)
        created = self.board.tool_args("kanban_create")
        self.assertEqual([c["assignee"] for c in created], ["coder"])
        rows = [d for d in self.decisions(wid) if d["action"] == "assign_agent"]
        self.assertIn("chosen earlier", str(rows[-1]["context"]))

    def test_a_choice_about_an_older_revision_is_said_out_loud_not_secretly_used(self) -> None:
        """A pick made against revision 1 does not speak for revision 2."""
        wid = self.make_workflow()
        self.assertTrue(self.choose(wid)["ok"])
        db.with_write(lambda conn: store.put_revision(
            conn, wid, make_graph((("n1", "task", "Do something else"), ("end", "terminal", "Done")),
                             (("n1", "end"),)), base_revision=1, actor="tester"))
        out = actions.create_tasks(wid, origin=Origin.ui(rpc="orchestrator.create_tasks",
                                                         confirmed=True))
        self.assertTrue(any("earlier revision" in g for g in out["gaps"]), out["gaps"])
        skipped = {s["node_id"]: s["reason"] for s in out["effect"]["skipped"]}
        self.assertIn("n1", skipped)
        self.assertIn("no assignee", skipped["n1"])
        self.assertEqual(self.board.tool_args("kanban_create"), [],
                         "an honoured stale choice would have created a task for coder")

    def test_the_detail_view_keeps_a_live_choice_apart_from_an_expired_one(self) -> None:
        wid = self.make_workflow()
        self.assertTrue(self.choose(wid)["ok"])
        detail = views.workflow_detail(wid)
        self.assertEqual([a["assignee"] for a in detail["assignments"]["active"]], ["coder"])
        self.assertTrue(detail["assignments"]["active"][0]["current"])
        db.with_write(lambda conn: store.put_revision(
            conn, wid, make_graph((("n1", "task", "Round two"), ("end", "terminal", "Done")),
                             (("n1", "end"),)), base_revision=1, actor="tester"))
        detail = views.workflow_detail(wid)
        self.assertFalse(detail["assignments"]["active"][0]["current"])
        self.assertIn("revision", detail["assignments"]["note"])
