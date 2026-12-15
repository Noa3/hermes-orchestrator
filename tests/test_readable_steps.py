"""Plan steps a person can read (1.0.0 R2): a step may carry its phase, a plain-language summary, acceptance criteria
and the result it should deliver. All four are optional, checked when given, and stored only when set — so every
plan stored before them keeps its content hash, and the key Hermes sees for its cards does not change."""

from __future__ import annotations

import unittest

from _support import ActionCase, actions, model, planning, two_node_plan
from orchestrator.actions import Origin

UI = Origin.ui(rpc="orchestrator.define_workflow", confirmed=True)

READABLE = {
    "nodes": [
        {"id": "research", "type": "task", "title": "Look at the existing code", "phase": "Research",
         "summary": "Find out how saving works today.", "acceptance": ["the save path is written down", "risks listed"],
         "expected_result": "A short note in docs/save.md"},
        {"id": "build", "type": "task", "title": "Implement autosave", "phase": "Implementation",
         "summary": "Save every five minutes.", "acceptance": ["a test proves the interval"]},
        {"id": "end", "type": "terminal", "title": "Done"},
    ],
    "edges": [{"source": "research", "target": "build"}, {"source": "build", "target": "end"}],
}


class ReadableSteps(ActionCase):

    def test_the_four_fields_are_stored_and_read_back(self) -> None:
        out = actions.define_workflow(origin=UI, key="readable", graph=READABLE)
        self.assertTrue(out["ok"], out.get("reason"))
        with actions.db_mod.db() as conn:
            graph = model.Graph.from_dict(actions.store_mod.get_workflow(conn, out["workflow_id"])["head_graph"])
        research = next(n for n in graph.nodes if n.id == "research")
        self.assertEqual(research.phase, "Research")
        self.assertEqual(research.summary, "Find out how saving works today.")
        self.assertEqual(research.acceptance, ("the save path is written down", "risks listed"))
        self.assertEqual(research.expected_result, "A short note in docs/save.md")
        self.assertEqual(next(n for n in graph.nodes if n.id == "build").expected_result, None)

    def test_a_plan_without_them_hashes_exactly_as_before(self) -> None:
        node = two_node_plan().nodes[0]
        self.assertEqual(set(node.to_dict()),
                         {"id", "type", "title", "assignee", "board", "prompt", "max_automatic_retries", "limits",
                          "metadata"},
                         "empty new fields are not written, so stored plans keep their content hash")

    def test_wrong_shapes_are_dropped_and_named_not_stored(self) -> None:
        bad = {"nodes": [{"id": "a", "type": "task", "title": "A", "acceptance": "just one string",
                          "phase": {"no": "object"}, "summary": 42},
                         {"id": "end", "type": "terminal", "title": "Done"}],
               "edges": [{"source": "a", "target": "end"}]}
        out = actions.define_workflow(origin=UI, key="bad-fields", graph=bad)
        self.assertTrue(out["ok"], out.get("reason"))
        text = " ".join(out.get("gaps") or [])
        for field in ("acceptance", "phase", "summary"):
            self.assertIn(field, text)
        with actions.db_mod.db() as conn:
            node = model.Graph.from_dict(actions.store_mod.get_workflow(conn, out["workflow_id"])["head_graph"]).nodes[0]
        self.assertEqual((node.acceptance, node.phase, node.summary), ((), None, None))

    def test_long_text_is_cut_and_said(self) -> None:
        long = {"nodes": [{"id": "a", "type": "task", "title": "A", "summary": "x" * 2000,
                           "acceptance": [f"criterion {i}" for i in range(20)]},
                          {"id": "end", "type": "terminal", "title": "Done"}],
                "edges": [{"source": "a", "target": "end"}]}
        out = actions.define_workflow(origin=UI, key="long-fields", graph=long)
        with actions.db_mod.db() as conn:
            node = model.Graph.from_dict(actions.store_mod.get_workflow(conn, out["workflow_id"])["head_graph"]).nodes[0]
        self.assertLessEqual(len(node.summary or ""), actions.SUMMARY_MAX)
        self.assertEqual(len(node.acceptance), actions.ACCEPTANCE_MAX)
        self.assertTrue(any("cut" in g for g in out.get("gaps") or []), out.get("gaps"))

    def test_the_planning_brief_asks_for_them(self) -> None:
        effective = {"default_autonomy": {"value": "manual"}, "planner_instructions": {"value": ""}}
        brief = planning.build_brief({"project_id": "p1", "name": "Autosave", "goal": "add autosave"}, effective,
                                     run_id="r1")
        for word in ("phase", "summary", "acceptance", "expected_result"):
            self.assertIn(word, brief)


if __name__ == "__main__":
    unittest.main()
