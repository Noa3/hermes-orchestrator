"""The validator is the one component that may say "no" to a plan (ARCHITECTURE.md § 7)."""

from __future__ import annotations

import unittest

from _support import ActionCase, db, model, policy, validate, views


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

    def test_the_workflows_own_board_must_be_one_the_host_has(self):
        # The workflow board is the slug every create carries, and Hermes refuses a board it never
        # created. Finding this at apply time means a plan gets authored, validated and assigned before
        # the first card fails, so V10 covers it at definition time too.
        g = build([("n1", "task", "Do"), ("end", "terminal", "Done")], [("n1", "end")])
        errs, _ = rules(validate.validate_graph(g, caller="user", boards=["default", "ops"],
                                                workflow_board="typo"))
        self.assertIn("V10", errs)
        clean = validate.validate_graph(g, caller="user", boards=["default", "ops"],
                                        workflow_board="ops")
        self.assertNotIn("V10", [f.rule for f in clean.errors])
        # An empty list means nothing could be read. That is a gap the caller reports, never a
        # violation invented here — Standalone installs have no boards to list.
        unknown = validate.validate_graph(g, caller="user", boards=[], workflow_board="typo")
        self.assertNotIn("V10", [f.rule for f in unknown.errors])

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


class TaskAncestry(unittest.TestCase):
    """Who a created card must wait for, read through the control nodes in between."""

    DIAMOND = build([("start", "task", "Split"), ("fan", "parallel", "Fan"),
                     ("a", "task", "A"), ("b", "task", "B"), ("join", "merge", "Join"),
                     ("write", "task", "Write"), ("end", "terminal", "End")],
                    [("start", "fan"), ("fan", "a"), ("fan", "b"), ("a", "join"), ("b", "join"),
                     ("join", "write"), ("write", "end")])

    def test_control_nodes_are_walked_through_not_stopped_at(self):
        self.assertEqual(self.DIAMOND.task_ancestors("write"), ("a", "b"))
        self.assertEqual(self.DIAMOND.task_ancestors("a"), ("start",))

    def test_a_direct_task_parent_still_counts(self):
        self.assertEqual(self.DIAMOND.task_ancestors("start"), ())

    def test_the_nearest_task_wins_and_nothing_is_reached_twice(self):
        # `deep` sits behind two chained control nodes and behind a task: only the nearest task on each
        # path is a parent, because that task already waits for what came before it.
        g = build([("t1", "task", "One"), ("m1", "dependency", "Dep"), ("m2", "barrier", "Barrier"),
                   ("deep", "task", "Deep"), ("other", "task", "Other"), ("end", "terminal", "End")],
                  [("t1", "m1"), ("m1", "m2"), ("m2", "deep"), ("other", "deep"), ("deep", "end")])
        self.assertEqual(g.task_ancestors("deep"), ("other", "t1"))

    def test_a_cycle_does_not_hang_the_walk(self):
        g = build([("t1", "task", "One"), ("x", "merge", "X"), ("y", "parallel", "Y"),
                   ("end", "terminal", "End")],
                  [("t1", "x"), ("x", "y"), ("y", "x"), ("y", "end")])
        self.assertEqual(g.task_ancestors("end"), ("t1",))


class RegistryProbe(unittest.TestCase):
    """V6 distinguishes "the probe says no" from "the probe cannot answer" (§ 7 V6).

    Both bugs lived here at once: the probe was read under a key the Registry never produces, so
    assignee existence was silently unchecked while the report looked clean.
    """

    def test_every_probe_shape_is_understood(self):
        self.assertIsNone(validate.probe_assignees(None))
        self.assertIsNone(validate.probe_assignees({}))
        self.assertIsNone(validate.probe_assignees({"assignees": [], "observed_assignees": []}))
        self.assertIsNone(validate.probe_assignees({"assignees": ["   "]}))
        self.assertEqual(validate.probe_assignees({"assignees": ["coder", " reviewer "]}),
                         {"coder", "reviewer"})
        self.assertEqual(validate.probe_assignees({"agents": [{"name": "coder"},
                                                              {"profile": "qa"}, "plain"]}),
                         {"coder", "qa", "plain"})
        self.assertEqual(validate.probe_assignees({"observed_assignees": ["worker"]}), {"worker"})
        self.assertEqual(
            validate.probe_assignees({"capabilities": {"coder": ["kanban_comment"]}}), {"coder"})

    def assigned(self, assignee):
        return model.Graph(
            nodes=(model.Node(id="n1", type="task", title="Do", assignee=assignee),
                   model.Node(id="end", type="terminal", title="Done")),
            edges=(model.Edge(source="n1", target="end"),))

    def test_known_assignee_raises_no_v6(self):
        report = validate.validate_graph(self.assigned("coder"), registry={"assignees": ["coder"]},
                                        caller="user")
        self.assertNotIn("V6", [f.rule for f in report.findings], report.to_dict())

    def test_unknown_assignee_is_a_hard_error(self):
        errs, _ = rules(validate.validate_graph(self.assigned("ghost"),
                                                registry={"assignees": ["coder"]}, caller="user"))
        self.assertIn("V6", errs)

    def test_profile_without_a_needed_tool_is_a_hard_error(self):
        node = model.Node(id="n1", type="task", title="Do", assignee="coder",
                          limits={"required_tools": ["kanban_comment"]})
        g = model.Graph(nodes=(node, model.Node(id="end", type="terminal", title="Done")),
                        edges=(model.Edge(source="n1", target="end"),))
        report = validate.validate_graph(g, registry={"capabilities": {"coder": ["file_read"]}},
                                         caller="user")
        self.assertIn("V6", [f.rule for f in report.errors])

    def test_a_probe_that_cannot_answer_is_a_gap_not_a_failure(self):
        for probe in ({}, {"ok": True}, None):
            report = validate.validate_graph(self.assigned("coder"), registry=probe, caller="user")
            errs, warns = rules(report)
            with self.subTest(probe=probe):
                self.assertNotIn("V6", errs, "an unusable probe must not read as a broken plan")
                self.assertIn("V6", warns, "nor as a checked one")
                self.assertTrue(any("was NOT checked" in g for g in report.gaps), report.gaps)


class AStartedPlanIsStillAValidPlan(ActionCase):
    """V8 said "nothing may depend on a node already done" and ran on the head revision — whose first step being
    done is simply progress. With the stored states a sweep writes, GET /validate called every running plan invalid
    (an error), and against the board it would have done so for every plan past its first step. What deserves a
    word is a step waiting on one that FAILED: it starts only if that step is tried again. Read from the board."""

    GRAPH = {"nodes": [{"id": "write", "type": "task", "title": "Write", "assignee": "coder"},
                       {"id": "check", "type": "task", "title": "Check", "assignee": "coder"},
                       {"id": "end", "type": "terminal", "title": "Done"}],
             "edges": [{"source": "write", "target": "check"}, {"source": "check", "target": "end"}]}

    def setUp(self) -> None:
        super().setUp()
        self.board.tasks[:] = [{"id": "t-1", "title": "Write", "assignee": "coder", "status": "done",
                                "session_id": None}]
        self.wid = self.make_workflow(graph=model.Graph.from_dict(self.GRAPH), bindings={"write": "t-1"})

    def record_as_a_sweep_would(self, node_id: str, state: str) -> None:
        db.with_write(lambda conn: conn.execute(
            "INSERT INTO projection (workflow_id, node_id, kanban_task_id, kanban_status, lease_state, derived_state,"
            " basis, seen_at) VALUES (?, ?, 't-1', ?, 'none', ?, 'read', 'now')", (self.wid, node_id, state, state)))

    def v8(self, report: dict) -> list[dict]:
        return [f for f in report.get("errors", []) + report.get("warnings", []) if f.get("rule") == "V8"]

    def test_a_finished_first_step_is_progress_not_an_invalid_plan(self) -> None:
        self.record_as_a_sweep_would("write", "done")
        report = views.validate_head(self.wid, caller="user")
        self.assertTrue(report["ok"], report.get("errors"))
        self.assertEqual(self.v8(report), [], "a step after a finished one is just the next step")

    def test_a_step_waiting_on_a_failed_one_is_named_and_the_plan_stays_valid(self) -> None:
        self.board.tasks[0].update(status="blocked", consecutive_failures=3)  # Hermes' breaker tripped
        report = views.validate_head(self.wid, caller="user")
        self.assertTrue(report["ok"], report.get("errors"))
        (finding,) = self.v8(report)
        self.assertEqual(finding["severity"], "warning")
        self.assertEqual(finding["node_ids"], ["write", "check"])
        self.assertIn("tried again", finding["message"])


if __name__ == "__main__":
    unittest.main()
