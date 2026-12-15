"""Limits a person can set (1.0.0 R10): the per-plan limits that are enforced — parallel cards, the plan's size, how
many automatic retries a step gets and how many recoveries a plan — can be changed on the page, are checked on the
server (whole numbers within bounds, unknown names refused), and change only what was sent: the other limits stay
as they were, instead of falling back to defaults."""

from __future__ import annotations

import unittest

from _support import ActionCase, actions, db, policy, rpc, store
from orchestrator.actions import Origin

UI = Origin.ui(rpc="test", confirmed=True)


class SettableLimits(ActionCase):

    def setUp(self) -> None:
        super().setUp()
        self.wid = self.make_workflow()

    def limits(self) -> policy.Limits:
        with actions.db_mod.db() as conn:
            return policy.Limits.from_json(store.get_policy(conn, self.wid)["limits"])

    def set(self, limits, mode="assisted"):
        return rpc.policy_set_handler({"workflow_id": self.wid, "mode": mode, "limits": limits, "confirmed": True})

    def test_a_change_keeps_every_limit_it_did_not_name(self) -> None:
        self.assertTrue(self.set({"max_parallel_tasks": 2, "max_automatic_recoveries_per_workflow": 5})["ok"])
        self.assertTrue(self.set({"max_automatic_retries": 3})["ok"])
        now = self.limits()
        self.assertEqual((now.max_parallel_tasks, now.max_automatic_recoveries_per_workflow, now.max_automatic_retries),
                         (2, 5, 3))

    def test_a_mode_change_alone_keeps_the_limits(self) -> None:
        self.set({"max_parallel_tasks": 2})
        self.assertTrue(rpc.policy_set_handler({"workflow_id": self.wid, "mode": "autonomous", "confirmed": True})["ok"])
        self.assertEqual(self.limits().max_parallel_tasks, 2)

    def test_wrong_values_are_refused_and_nothing_moves(self) -> None:
        self.set({"max_parallel_tasks": 3})
        for bad in ({"max_parallel_tasks": "5"}, {"max_parallel_tasks": 0}, {"max_parallel_tasks": 101},
                    {"max_automatic_retries": -1}, {"max_parallel_tasks": 2.5}, {"max_parallel_tasks": True},
                    {"no_such_limit": 1}):
            out = self.set(bad)
            self.assertFalse(out["ok"], bad)
            self.assertIn(next(iter(bad)), out.get("reason") or out.get("error"))
        self.assertEqual(self.limits().max_parallel_tasks, 3)

    def test_the_settable_limits_are_named_with_their_bounds(self) -> None:
        names = {spec["key"] for spec in policy.SETTABLE_LIMITS}
        self.assertEqual(names, {"max_parallel_tasks", "max_agents", "max_fan_out", "max_nodes",
                                 "max_automatic_retries", "max_automatic_recoveries_per_workflow",
                                 "blocked_attention_window_s"})
        for spec in policy.SETTABLE_LIMITS:
            self.assertLessEqual(spec["min"], getattr(policy.Limits(), spec["key"]))
            self.assertGreaterEqual(spec["max"], getattr(policy.Limits(), spec["key"]))

    def test_the_pane_reads_the_bounds_and_each_plans_limits(self) -> None:
        from _support import views
        settable = {spec["key"]: spec for spec in views.policy_view()["settable"]}
        self.assertEqual(settable["max_parallel_tasks"]["default"], policy.Limits().max_parallel_tasks)
        self.set({"max_parallel_tasks": 2})
        self.assertEqual(views.status(self.wid)["workflows"][0]["policy"]["limits"]["max_parallel_tasks"], 2)

    def test_the_answer_says_what_changed_and_nothing_that_did_not(self) -> None:
        only_limit = self.set({"max_parallel_tasks": 2}, mode="manual")
        self.assertNotIn("autonomy changed", only_limit["reason"], "the mode stayed manual")
        self.assertIn("max_parallel_tasks 4 → 2", only_limit["reason"])
        only_mode = rpc.policy_set_handler({"workflow_id": self.wid, "mode": "assisted", "confirmed": True})
        self.assertIn("autonomy changed from manual to assisted", only_mode["reason"])
        self.assertNotIn("→", only_mode["reason"].split(";")[0].replace("manual to assisted", ""))
        both = self.set({"max_automatic_retries": 2}, mode="manual")
        self.assertIn("autonomy changed from assisted to manual", both["reason"])
        self.assertIn("max_automatic_retries 1 → 2", both["reason"])
        same = self.set({"max_automatic_retries": 2}, mode="manual")
        self.assertIn("nothing changed", same["reason"])

    def test_the_change_is_audited_with_both_ends(self) -> None:
        self.set({"max_parallel_tasks": 2})
        self.set({"max_parallel_tasks": 6})
        rows = self.events_of("policy.set")
        last = rows[-1]["payload"].replace(" ", "")
        self.assertIn('"max_parallel_tasks":6', last)
        self.assertIn('"limits_before"', last, "the audit names what the limits were before the change")


if __name__ == "__main__":
    unittest.main()
