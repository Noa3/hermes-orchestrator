"""Re-planning made visible (REQUIREMENTS 38.11): each revision of a plan with the reason it was stored, what it
changed against the one before, and what that means for work that already exists — a new revision never changes a
card that was already made, so a changed or removed node that is bound to a card is named as such."""

from __future__ import annotations

import os
import shutil
import tempfile
import unittest

from _support import FakeBoard, actions, api, db, revisions

UI = actions.Origin.ui(rpc="test", confirmed=True)
V1 = {"nodes": [{"id": "draft", "type": "task", "title": "Draft", "assignee": "coder"},
                {"id": "review", "type": "task", "title": "Review", "assignee": "coder"},
                {"id": "end", "type": "terminal", "title": "Done"}],
      "edges": [{"source": "draft", "target": "review"}, {"source": "review", "target": "end"}]}


class GraphDiff(unittest.TestCase):
    def test_the_first_revision_adds_everything(self) -> None:
        d = revisions.graph_diff(None, V1)
        self.assertEqual([n["id"] for n in d["added"]], ["draft", "review", "end"])
        self.assertEqual((d["removed"], d["changed"], d["edges_added"], d["edges_removed"]), ([], [], 2, 0))

    def test_added_removed_and_changed_nodes_with_the_fields_that_changed(self) -> None:
        v2 = {"nodes": [{"id": "draft", "type": "task", "title": "Draft the notes", "assignee": "coder"},
                        {"id": "check", "type": "task", "title": "Check links", "assignee": "coder"},
                        {"id": "end", "type": "terminal", "title": "Done"}],
              "edges": [{"source": "draft", "target": "check"}, {"source": "check", "target": "end"}]}
        d = revisions.graph_diff(V1, v2)
        self.assertEqual([n["id"] for n in d["added"]], ["check"])
        self.assertEqual([n["id"] for n in d["removed"]], ["review"])
        self.assertEqual(d["changed"], [{"id": "draft", "title": "Draft the notes", "fields": ["title"]}])
        self.assertEqual((d["edges_added"], d["edges_removed"]), (2, 2))

    def test_an_identical_graph_changes_nothing(self) -> None:
        d = revisions.graph_diff(V1, V1)
        self.assertEqual((d["added"], d["removed"], d["changed"], d["edges_added"], d["edges_removed"]), ([], [], [], 0, 0))


class History(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-revisions-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        db.connect(create=True).close()
        self.board = FakeBoard(assignees=("coder",), tasks=[])
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.set_handles, dispatch=None)
        self.wid = actions.define_workflow(origin=UI, key="notes", graph=V1)["workflow_id"]
        actions.create_tasks(self.wid, origin=UI, node_ids=["draft"], assignees={"draft": "coder"})
        v2 = {"nodes": [{"id": "draft", "type": "task", "title": "Draft the notes", "assignee": "coder"},
                        {"id": "end", "type": "terminal", "title": "Done"}],
              "edges": [{"source": "draft", "target": "end"}]}
        actions.define_workflow(origin=UI, key="notes", graph=v2, note="the review step is not needed")

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def test_newest_first_with_reason_change_and_impact(self) -> None:
        out = revisions.history(self.wid)
        self.assertTrue(out["ok"], out)
        self.assertEqual([r["revision"] for r in out["revisions"]], [2, 1])
        newest = out["revisions"][0]
        self.assertEqual(newest["reason"], "the review step is not needed")
        self.assertEqual([n["id"] for n in newest["change"]["removed"]], ["review"])
        self.assertEqual(newest["change"]["changed"][0]["fields"], ["title"])
        # The changed node already has a card: the new revision does not change it, and the answer says so.
        self.assertEqual([i["node_id"] for i in newest["impact"]], ["draft"])
        self.assertTrue(newest["impact"][0]["task_id"])
        self.assertEqual(out["revisions"][1]["impact"], [])

    def test_the_route_answers_and_an_unknown_plan_is_404(self) -> None:
        route, path, query = api.resolve_get(f"/workflows/{self.wid}/revisions")
        status, body = route["handler"](query, path)
        self.assertEqual(status, 200)
        self.assertEqual(body["revisions"][0]["revision"], 2)
        route, path, query = api.resolve_get("/workflows/wf_nope/revisions")
        self.assertEqual(route["handler"](query, path)[0], 404)


if __name__ == "__main__":
    unittest.main()
