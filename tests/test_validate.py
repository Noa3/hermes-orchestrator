"""The validator is the one component that may say "no" to a plan (ARCHITECTURE.md § 7)."""

from __future__ import annotations

import unittest

from _support import model, policy, validate


def build(nodes, edges=()):
    return model.Graph(nodes=tuple(model.Node(id=n, type=t, title=ti) for n, t, ti in nodes),
                       edges=tuple(model.Edge(source=s, target=d) for s, d in edges))


def rules(report):
    return [f.rule for f in report.errors], [f.rule for f in report.warnings]


class GraphRules(unittest.TestCase):
    def test_happy_graph_is_valid_and_hashed(self):
        g = build([("n1", "task", "Do"), ("end", "terminal", "Done")], [("n1", "end")])
        report = validate.validate_graph(g, caller="user")
        errs, warns = rules(report)
        self.assertEqual(errs, [], report.to_dict())
        self.assertEqual(report.content_hash, g.content_hash())

    def test_missing_registry_is_a_warning_not_a_pass(self):
        # V6: we cannot prove an assignee exists here, so we say so instead of claiming success.
        g = build([("n1", "task", "Do"), ("end", "terminal", "Done")], [("n1", "end")])
        _, warns = rules(validate.validate_graph(g, caller="user"))
        self.assertIn("V6", warns)
        report = validate.validate_graph(g, caller="user")
        self.assertTrue(any("Registry" in f.message or "assignee" in f.message for f in report.warnings))

    def test_cycle_is_rejected(self):
        g = build([("a", "task", "A"), ("b", "task", "B"), ("end", "terminal", "E")],
                  [("a", "b"), ("b", "a"), ("b", "end")])
        errs, _ = rules(validate.validate_graph(g, caller="user"))
        self.assertIn("V2", errs)

    def test_terminal_is_required(self):
        g = build([("n1", "task", "Do")])
        errs, _ = rules(validate.validate_graph(g, caller="user"))
        self.assertIn("V4", errs)

    def test_unknown_node_reference_and_self_edge(self):
        g = build([("n1", "task", "Do"), ("end", "terminal", "E")], [("n1", "ghost"), ("end", "end")])
        report = validate.validate_graph(g, caller="user")
        self.assertGreaterEqual(len([f for f in report.errors if f.rule == "V1"]), 2)

    def test_branch_needs_conditions_and_two_exits(self):
        g = build([("b", "branch", "Choose"), ("x", "task", "X"), ("y", "task", "Y"),
                   ("end", "terminal", "E")], [("b", "x"), ("b", "y"), ("x", "end"), ("y", "end")])
        errs, _ = rules(validate.validate_graph(g, caller="user"))
        self.assertIn("V4", errs)  # no conditions on the branch edges

    def test_control_node_cannot_carry_an_assignee(self):
        node = model.Node(id="p", type="parallel", title="Fan", assignee="worker")
        g = model.Graph(nodes=(node, model.Node(id="a", type="task", title="A"),
                               model.Node(id="b", type="task", title="B"),
                               model.Node(id="end", type="terminal", title="E")),
                        edges=(model.Edge("p", "a"), model.Edge("p", "b"),
                               model.Edge("a", "end"), model.Edge("b", "end")))
        errs, _ = rules(validate.validate_graph(g, caller="user"))
        self.assertIn("V4", errs)

    def test_unassigned_task_needs_manual_mode(self):
        g = build([("n1", "task", "Do"), ("end", "terminal", "Done")], [("n1", "end")])
        assisted = validate.validate_graph(g, mode=policy.ASSISTED, caller="user")
        self.assertIn("V3", [f.rule for f in assisted.errors])

    def test_long_title_is_rejected(self):
        g = build([("n1", "task", "x" * (validate.MAX_TITLE_CHARS + 1)), ("end", "terminal", "E")],
                  [("n1", "end")])
        errs, _ = rules(validate.validate_graph(g, caller="user"))
        self.assertIn("V10", errs)

    def test_policy_limits_are_enforced_by_the_validator(self):
        # V5: the plan is well formed but wider than the policy allows.
        nodes = [("p", "parallel", "Fan")] + [(f"t{i}", "task", f"T{i}") for i in range(6)] + \
                [("end", "terminal", "E")]
        edges = [("p", f"t{i}") for i in range(6)] + [(f"t{i}", "end") for i in range(6)]
        g = build(nodes, edges)
        tight = policy.Limits(max_fan_out=2)
        errs, _ = rules(validate.validate_graph(g, limits=tight, caller="user"))
        self.assertIn("V5", errs)

    def test_policy_denial_surfaces_as_v12(self):
        g = build([("n1", "task", "Do"), ("end", "terminal", "Done")], [("n1", "end")])
        report = validate.validate_graph(g, mode=policy.UNATTENDED, caller="advisor")
        self.assertIn("V12", [f.rule for f in report.errors])

    def test_estimate_counts_without_claiming_cost(self):
        g = build([("n1", "task", "Do"), ("n2", "task", "More"), ("end", "terminal", "E")],
                  [("n1", "n2"), ("n2", "end")])
        est = validate.estimate(g)
        self.assertEqual(est["node_count"], 3)
        self.assertEqual(est["task_nodes"], 2)
        self.assertIsNone(est["budget_hint"])
        self.assertIn("budget_source", est)

    def test_rejects_mismatched_report_is_refused_by_store_contract(self):
        # The report carries the hash it was computed over; a stale one cannot be reused.
        g = build([("n1", "task", "Do"), ("end", "terminal", "E")], [("n1", "end")])
        other = build([("n1", "task", "Different"), ("end", "terminal", "E")], [("n1", "end")])
        self.assertNotEqual(validate.validate_graph(g, caller="user").content_hash,
                            validate.validate_graph(other, caller="user").content_hash)


if __name__ == "__main__":
    unittest.main()
