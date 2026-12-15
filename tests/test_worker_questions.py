"""A worker's question reaches the person at once, and the person's answer lets the work go on (REQUIREMENTS F5/WT.5,
MASTER_ROADMAP M102-13).

Found with a real worker (desktop/e2e/orchestrator.real-decision.e2e.ts): the worker blocked its card with Hermes'
``needs_input`` and asked "Which colour?" — and the pane said "Needs Attention (0)" and "Nothing needs you right now".
A question became an item only through an advisor sweep plus its waiting window (an hour by default; the schedule is
off by default). And an answer could not have released it anyway: ``reply_attention`` wrote the comment only, while
Hermes keeps a ``needs_input`` card blocked "until a human unblocks" (hermes_cli/kanban_db.py, block routing).

Now every read of Needs Attention (and the status) asks the board: a card of a plan that the board shows blocked as
``needs_input`` is a question, listed beside the stored items without any sweep and without writing anything. A
person's confirmed answer records the question as an item, posts the answer on the card and lets the card continue
(``kanban_unblock``) — not counted as a recovery. An agent's answer stays a comment: a person's question is not
released by an agent.
"""

from __future__ import annotations

from _support import ActionCase, actions, db, hooks, rpc, views

UI = actions.Origin.ui(rpc="test", confirmed=True)
AGENT = actions.Origin.tool(tool="orchestrator_attention_reply")
PLAN = {"nodes": [{"id": "pick", "type": "task", "title": "Pick the colour", "assignee": "coder"},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "pick", "target": "end"}]}


class WorkerQuestions(ActionCase):

    def setUp(self) -> None:
        super().setUp()
        self.board.model_kanban_idempotency()
        self.wid = actions.define_workflow(origin=UI, key="questions", graph=PLAN)["workflow_id"]
        self.card = actions.create_tasks(self.wid, origin=UI, node_ids=["pick"],
                                         assignees={"pick": "coder"})["effect"]["created"][0]["task_id"]
        self.task = {"id": self.card, "title": "Pick the colour", "assignee": "coder", "status": "running",
                     "block_kind": None, "consecutive_failures": 0, "session_id": "sess-9"}
        self.board.tasks.append(self.task)

        def unblock(args: dict) -> dict:
            if args.get("task_id") == self.card:
                self.task.update(status="ready", block_kind=None)
            return {"ok": True, "task_id": args.get("task_id"), "status": "ready"}
        self.board.replies["kanban_unblock"] = unblock

    def ask(self, question: str | None = "Which colour?", kind: str = "needs_input") -> None:
        self.task.update(status="blocked", block_kind=kind)
        if question:
            hooks.make_handler("kanban_task_blocked")(task_id=self.card, board="default", assignee="coder",
                                                      run_id=1, reason=question)

    def rows(self, table: str) -> int:
        return int(db.connect().execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0])

    def calls(self, tool: str) -> list[dict]:
        return [args for name, args in self.board.calls if name == tool]

    # --- the question is shown --------------------------------------------------------------------------------
    def test_a_worker_question_is_listed_at_once_without_a_sweep_and_without_a_write(self) -> None:
        self.ask()
        before = (self.rows("attention"), self.rows("event"))
        page = views.attention(workflow_id=self.wid)
        self.assertEqual((self.rows("attention"), self.rows("event")), before, "a read writes nothing")
        (question,) = page["questions"]
        self.assertEqual((question["node_id"], question["kanban_task_id"]), ("pick", self.card))
        self.assertEqual(question["question"], "Which colour?")
        self.assertEqual(question["step_title"], "Pick the colour")
        self.assertEqual(page["totals"]["questions"], 1)
        status = views.status()
        mine = next(w for w in status["workflows"] if w["workflow_id"] == self.wid)
        self.assertEqual(mine["attention"]["questions"], 1, "the header counts it too")
        self.assertEqual(status["attention_totals"]["questions"], 1)

    def test_without_the_hook_the_question_says_where_to_read_it(self) -> None:
        self.ask(question=None)  # the worker ran in another bot: its hook never reached this database
        (question,) = views.attention(workflow_id=self.wid)["questions"]
        self.assertIsNone(question["question"])
        self.assertEqual(question["kanban_task_id"], self.card)

    def test_other_kinds_of_stop_are_not_questions(self) -> None:
        for kind in ("dependency", "capability", "transient", None):
            with self.subTest(kind=kind):
                self.task.update(status="blocked", block_kind=kind)
                self.assertEqual(views.attention(workflow_id=self.wid)["questions"], [])
        self.task.update(status="running", block_kind=None)
        self.assertEqual(views.attention(workflow_id=self.wid)["questions"], [])

    def test_a_question_with_an_open_item_is_not_listed_twice(self) -> None:
        self.ask()
        db.with_write(lambda conn: actions.open_attention(
            conn, workflow_id=self.wid, node_id="pick", kanban_task_id=self.card, cause_class="blocked_too_long",
            problem="blocked for an hour", observed_cause="seen by a sweep"))
        page = views.attention(workflow_id=self.wid)
        self.assertEqual(page["questions"], [])
        self.assertEqual(len(page["items"]), 1)

    # --- the answer -------------------------------------------------------------------------------------------
    def test_a_persons_answer_posts_it_lets_the_card_continue_and_records_it(self) -> None:
        self.ask()
        out = rpc.attention_reply_handler({"workflow_id": self.wid, "node_id": "pick", "text": "Teal.",
                                           "confirmed": True, "resolve": True})
        self.assertTrue(out["ok"], out.get("reason"))
        self.assertTrue(out["effect"]["continued"])
        (comment,) = self.calls("kanban_comment")
        self.assertEqual(comment["task_id"], self.card)
        self.assertTrue(comment["body"].startswith("Teal."))
        (unblock,) = self.calls("kanban_unblock")
        self.assertEqual(unblock["task_id"], self.card)
        self.assertEqual(self.task["status"], "ready")
        item = db.connect().execute("SELECT * FROM attention WHERE workflow_id = ?", (self.wid,)).fetchone()
        self.assertEqual((item["cause_class"], item["state"]), ("needs_input", "resolved"))
        self.assertIn("Which colour?", item["problem"])
        self.assertEqual(self.rows("attempt"), 0, "answering a question is not a recovery")
        self.assertEqual(views.attention(workflow_id=self.wid)["questions"], [])

    def test_a_persons_answer_to_a_stored_item_also_lets_the_card_continue(self) -> None:
        # The bug as it was: the advisor's item for the stopped card, answered — and the card stayed blocked.
        self.ask()
        item_id, _ = db.with_write(lambda conn: actions.open_attention(
            conn, workflow_id=self.wid, node_id="pick", kanban_task_id=self.card, cause_class="blocked_too_long",
            problem="blocked for an hour", observed_cause="block_kind='needs_input'"))
        out = actions.reply_attention(item_id, origin=UI, text="Teal.")
        self.assertTrue(out["ok"], out.get("reason"))
        self.assertEqual(len(self.calls("kanban_unblock")), 1)
        self.assertEqual(self.task["status"], "ready")

    def test_an_agents_answer_stays_a_comment_and_the_card_waits_for_a_person(self) -> None:
        self.ask()
        item_id, _ = db.with_write(lambda conn: actions.open_attention(
            conn, workflow_id=self.wid, node_id="pick", kanban_task_id=self.card, cause_class="needs_input",
            problem="asks", observed_cause="needs_input"))
        actions.set_policy(origin=UI, workflow_id=self.wid, mode="autonomous")
        out = actions.reply_attention(item_id, origin=AGENT, text="Probably teal.")
        self.assertEqual(self.calls("kanban_unblock"), [], "an agent does not release a person's question")
        self.assertEqual(self.task["status"], "blocked")
        self.assertTrue(any("person" in g for g in out.get("gaps") or []), out.get("gaps"))

    def test_answering_where_nothing_asks_is_refused_and_writes_nothing(self) -> None:
        out = rpc.attention_reply_handler({"workflow_id": self.wid, "node_id": "pick", "text": "Teal.",
                                           "confirmed": True, "resolve": True})
        self.assertFalse(out["ok"])
        self.assertEqual(self.calls("kanban_comment") + self.calls("kanban_unblock"), [])
        self.assertEqual(self.rows("attention"), 0)

    def test_when_the_host_refuses_to_let_it_go_the_item_stays_open(self) -> None:
        self.ask()
        self.board.replies["kanban_unblock"] = {"ok": False, "error": "task is locked"}
        out = rpc.attention_reply_handler({"workflow_id": self.wid, "node_id": "pick", "text": "Teal.",
                                           "confirmed": True, "resolve": True})
        self.assertFalse(out["effect"]["continued"])
        self.assertEqual(len(self.calls("kanban_comment")), 1, "the answer is on the card")
        item = db.connect().execute("SELECT state FROM attention WHERE workflow_id = ?", (self.wid,)).fetchone()
        self.assertEqual(item["state"], "open", "it still needs someone to let the card go on")
        self.assertTrue(any("task is locked" in g for g in out.get("gaps") or []), out.get("gaps"))


if __name__ == "__main__":
    import unittest
    unittest.main()
