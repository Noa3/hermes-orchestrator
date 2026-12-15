"""An independent review (REQUIREMENTS 38.23 "never trust done, independent review"): a review node is not given to the
bot that did the work it reviews. Checked by the Validator on the plan (V15) and again by `create_tasks` on the
assignees each card would really get, so the start dialog cannot route a review back to its author."""

from __future__ import annotations

import os
import shutil
import tempfile
import unittest

from _support import FakeBoard, actions, db, model, validate

UI = actions.Origin.ui(rpc="test", confirmed=True)


def plan(writer: str | None, reviewer: str | None, *, through_merge: bool = False) -> dict:
    nodes = [{"id": "write", "type": "task", "title": "Write", **({"assignee": writer} if writer else {})},
             {"id": "review", "type": "review", "title": "Review", **({"assignee": reviewer} if reviewer else {})},
             {"id": "end", "type": "terminal", "title": "Done"}]
    edges = [{"source": "write", "target": "review"}, {"source": "review", "target": "end"}]
    if through_merge:
        # Two pieces of work joined before the review: the author of either one may not review.
        nodes = [{"id": "fan", "type": "parallel", "title": "fan out"},
                 nodes[0], {"id": "notes", "type": "task", "title": "Notes", "assignee": "vela"},
                 {"id": "join", "type": "merge", "title": "join"}, nodes[1], nodes[2]]
        edges = [{"source": "fan", "target": "write"}, {"source": "fan", "target": "notes"},
                 {"source": "write", "target": "join"}, {"source": "notes", "target": "join"},
                 {"source": "join", "target": "review"}, {"source": "review", "target": "end"}]
    return {"nodes": nodes, "edges": edges}


def rules(graph: dict) -> list[str]:
    return [f.rule for f in validate.validate_graph(model.Graph.from_dict(graph)).errors]


class IndependentReview(unittest.TestCase):
    def test_a_review_by_the_author_is_refused(self) -> None:
        self.assertIn("V15", rules(plan("coder", "coder")))

    def test_a_review_by_someone_else_is_fine(self) -> None:
        self.assertNotIn("V15", rules(plan("coder", "vela")))

    def test_control_nodes_in_between_do_not_hide_the_author(self) -> None:
        self.assertIn("V15", rules(plan("coder", "coder", through_merge=True)))

    def test_with_only_one_bot_it_is_a_warning_not_a_dead_end(self) -> None:
        # A person with a single bot cannot have an independent review; refusing would leave the plan unfinishable.
        def findings(**kw):
            return {(f.rule, f.severity) for f in validate.validate_graph(model.Graph.from_dict(plan("coder", "coder")), **kw).findings}
        self.assertIn(("V15", "warning"), findings(registry={"assignees": ["coder"]}))
        self.assertIn(("V15", "warning"), findings(registry={"assignees": ["coder", "vela"]}, allowed_assignees=["coder"]))
        self.assertIn(("V15", "error"), findings(registry={"assignees": ["coder", "vela"]}))

    def test_without_both_assignees_there_is_nothing_to_judge_yet(self) -> None:
        self.assertNotIn("V15", rules(plan("coder", None)))
        self.assertNotIn("V15", rules(plan(None, "coder")))


class IndependentReviewAtStart(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-review-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        db.connect(create=True).close()
        self.board = FakeBoard(assignees=("coder", "vela"), tasks=[])
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.set_handles, dispatch=None)

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def test_the_start_dialog_cannot_give_the_review_to_the_author(self) -> None:
        wid = actions.define_workflow(origin=UI, key="p", graph=plan("coder", None))["workflow_id"]
        actions.create_tasks(wid, origin=UI, node_ids=["write"], assignees={"write": "coder"})
        self.assertEqual(len(self.board.tool_args("kanban_create")), 1)
        self.board.calls.clear()
        out = actions.create_tasks(wid, origin=UI, node_ids=["review"], assignees={"review": "coder"})
        self.assertEqual(self.board.tool_args("kanban_create"), [], out.get("reason"))
        self.assertIn("independent", str(out))
        ok = actions.create_tasks(wid, origin=UI, node_ids=["review"], assignees={"review": "vela"})
        self.assertEqual([a["assignee"] for a in self.board.tool_args("kanban_create")], ["vela"], ok.get("reason"))

    def test_a_single_bot_may_review_its_own_work_and_the_answer_says_so(self) -> None:
        single = FakeBoard(assignees=("coder",), tasks=[])
        single.patch(self)
        actions.set_handles(dispatch=single.dispatch)
        wid = actions.define_workflow(origin=UI, key="solo", graph=plan("coder", None))["workflow_id"]
        actions.create_tasks(wid, origin=UI, node_ids=["write"], assignees={"write": "coder"})
        single.calls.clear()
        out = actions.create_tasks(wid, origin=UI, node_ids=["review"], assignees={"review": "coder"})
        self.assertEqual([a["assignee"] for a in single.tool_args("kanban_create")], ["coder"], out.get("reason"))
        self.assertIn("not independent", str(out))


if __name__ == "__main__":
    unittest.main()
