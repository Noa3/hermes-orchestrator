"""A workflow whose every card is done must not read as ``running`` forever — and must not complete itself.

Finding (review, 15 Dec 2026): the stored ``status`` stayed ``running`` after every task was done. The answer
is not to write ``completed`` on a board change (an agent's "done" is not a check, § 13) but to derive what a
person should see: ``reviewing`` — done on the board, awaiting acceptance. These tests pin the mapping and that
``GET /status`` carries it for each workflow.
"""

from __future__ import annotations

import unittest

from _support import ActionCase, lifecycle, views


def derive(stored, states, task_nodes=("a", "b"), bound=("a", "b"), read=True):
    return lifecycle.derive(stored, states=states, task_nodes=task_nodes, bound_nodes=bound, board_read=read)


class Mapping(unittest.TestCase):

    def test_every_card_done_is_reviewing_not_running_and_not_completed(self):
        out = derive("running", {"done": 2})
        self.assertEqual(out["state"], "reviewing")
        self.assertTrue(out["derived"])
        self.assertIn("acceptance", out["reason"])

    def test_a_step_without_a_card_keeps_it_from_reviewing(self):
        # The plan has three steps; two cards exist and are done; the third waits for its parents' cards.
        out = derive("running", {"done": 2}, task_nodes=("a", "b", "c"), bound=("a", "b"))
        self.assertEqual(out["state"], "waiting")
        self.assertIn("1 step(s) without a card", out["reason"])

    def test_a_blocked_card_makes_the_workflow_blocked(self):
        self.assertEqual(derive("running", {"done": 1, "blocked": 1})["state"], "blocked")

    def test_nothing_running_and_something_failed_is_failed(self):
        self.assertEqual(derive("running", {"done": 1, "failed": 1})["state"], "failed")

    def test_cards_not_started_yet_are_waiting(self):
        self.assertEqual(derive("running", {"ready": 2})["state"], "waiting")

    def test_a_running_card_is_running(self):
        self.assertEqual(derive("running", {"running": 1, "ready": 1})["state"], "running")

    def test_decisions_are_never_overridden_by_the_board(self):
        for stored in ("draft", "validated", "paused", "completed", "abandoned"):
            out = derive(stored, {"done": 2})
            self.assertEqual(out["state"], stored)
            self.assertFalse(out["derived"])

    def test_without_a_board_read_nothing_is_derived(self):
        out = derive("running", {"done": 2}, read=False)
        self.assertEqual((out["state"], out["derived"]), ("running", False))

    def test_the_lists_say_which_states_are_stored_and_which_derived(self):
        self.assertEqual(set(lifecycle.STORED) | set(lifecycle.DERIVED), set(lifecycle.ALL))
        self.assertFalse(set(lifecycle.STORED) & set(lifecycle.DERIVED))
        self.assertNotIn("completed", lifecycle.DERIVED, "nothing completes on its own")


class StatusCarriesIt(ActionCase):

    def test_status_reports_reviewing_for_a_running_plan_whose_cards_are_all_done(self):
        wid = self.make_workflow(status="running", bindings={"n1": "t-1"})
        self.board.tasks = [{"id": "t-1", "title": "First", "assignee": "coder", "status": "done",
                             "session_id": None}]
        out = views.status(wid)
        flow = out["workflows"][0]
        self.assertEqual(flow["status"], "running", "the stored control state is not rewritten")
        self.assertEqual(flow["lifecycle"]["state"], "reviewing", flow.get("lifecycle"))

    def test_status_names_the_project_a_plan_belongs_to_for_the_header(self):
        wid = self.make_workflow()
        self.assertIsNone(views.status(wid)["workflows"][0]["project"], "a plan in no project says so")
        from _support import db, store
        pid = db.with_write(lambda conn: store.create_project(conn, name="Project Alpha"))["project_id"]
        db.with_write(lambda conn: store.link_workflow(conn, pid, wid))
        self.assertEqual(views.status(wid)["workflows"][0]["project"], {"id": pid, "name": "Project Alpha"})


if __name__ == "__main__":
    unittest.main()
