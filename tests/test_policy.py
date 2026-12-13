"""The autonomy table is data, not vibes: one row per action per mode (ARCHITECTURE.md § 10)."""

from __future__ import annotations

import unittest

from _support import policy


class Table(unittest.TestCase):
    def test_read_is_always_allowed(self):
        for mode in (policy.MANUAL, policy.ASSISTED, policy.AUTONOMOUS, policy.UNATTENDED):
            for caller in (policy.USER_CALLER, policy.AGENT_CALLER, policy.ADVISOR_CALLER):
                self.assertTrue(policy.check(policy.ACTION_READ, mode=mode, caller=caller).allowed)

    def test_approval_answer_is_never_allowed(self):
        # I5: a Hermes approval prompt is answered by a human in Hermes, not by us.
        for mode in (policy.MANUAL, policy.ASSISTED, policy.AUTONOMOUS, policy.UNATTENDED):
            for caller in (policy.USER_CALLER, policy.AGENT_CALLER, policy.ADVISOR_CALLER):
                d = policy.check(policy.ACTION_ANSWER_APPROVAL, mode=mode, caller=caller)
                self.assertFalse(d.allowed, (mode, caller))

    def test_dispatch_kick_is_a_human_action(self):
        # The only dispatcher is Hermes' own; nudging it stays a user gesture (I3).
        self.assertTrue(policy.check(policy.ACTION_NUDGE_DISPATCH, mode=policy.ASSISTED,
                                    caller=policy.USER_CALLER).allowed)
        for caller in (policy.AGENT_CALLER, policy.ADVISOR_CALLER):
            self.assertFalse(policy.check(policy.ACTION_NUDGE_DISPATCH, mode=policy.AUTONOMOUS,
                                         caller=caller).allowed, caller)

    def test_git_action_needs_both_permission_and_an_explicit_path(self):
        self.assertFalse(policy.check(policy.ACTION_GIT_WORKTREE, mode=policy.AUTONOMOUS,
                                     caller=policy.USER_CALLER).allowed)
        allowed = policy.Limits(allow_git_actions=True)
        # Opting in is not enough: an unbounded git action is refused before anything runs.
        self.assertFalse(policy.check(policy.ACTION_GIT_WORKTREE, mode=policy.AUTONOMOUS,
                                     caller=policy.USER_CALLER, limits=allowed).allowed)
        self.assertTrue(policy.check(policy.ACTION_GIT_WORKTREE, mode=policy.AUTONOMOUS,
                                    caller=policy.USER_CALLER, limits=allowed,
                                    context={"path": "/work/tree"}).allowed)
        self.assertFalse(policy.check(policy.ACTION_GIT_WORKTREE, mode=policy.UNATTENDED,
                                     caller=policy.USER_CALLER, limits=allowed,
                                    context={"path": "/work/tree"}).allowed)

    def test_skip_and_cancel_follow_their_own_row(self):
        # § 10: a human-facing mode may skip or cancel; Autonomous needs it listed, Unattended never.
        self.assertTrue(policy.check(policy.ACTION_SKIP_CANCEL, mode=policy.MANUAL,
                                    caller=policy.USER_CALLER).allowed)
        self.assertFalse(policy.check(policy.ACTION_SKIP_CANCEL, mode=policy.AUTONOMOUS,
                                     caller=policy.USER_CALLER).allowed)
        self.assertTrue(policy.check(policy.ACTION_SKIP_CANCEL, mode=policy.AUTONOMOUS,
                                    caller=policy.USER_CALLER,
                                    limits=policy.Limits(allow_skip_cancel=True)).allowed)
        self.assertFalse(policy.check(policy.ACTION_SKIP_CANCEL, mode=policy.UNATTENDED,
                                     caller=policy.USER_CALLER,
                                     limits=policy.Limits(allow_skip_cancel=True)).allowed)

    def test_network_use_needs_a_declared_allowlist(self):
        self.assertFalse(policy.check(policy.ACTION_NETWORK, mode=policy.AUTONOMOUS,
                                     caller=policy.USER_CALLER,
                                     context={"network_target": "example.com"}).allowed)
        listed = policy.Limits(network_allowlist=("example.com",))
        self.assertTrue(policy.check(policy.ACTION_NETWORK, mode=policy.AUTONOMOUS,
                                    caller=policy.USER_CALLER, limits=listed,
                                    context={"network_target": "api.example.com"}).allowed)
        self.assertFalse(policy.check(policy.ACTION_NETWORK, mode=policy.AUTONOMOUS,
                                     caller=policy.USER_CALLER, limits=listed,
                                     context={"network_target": "evil.com"}).allowed)

    def test_unattended_denies_agent_initiated_work(self):
        d = policy.check(policy.ACTION_ASSIGN_AGENT, mode=policy.UNATTENDED, caller=policy.AGENT_CALLER)
        self.assertFalse(d.allowed)
        self.assertTrue(d.reason)

    def test_unknown_inputs_are_denied_not_crashed(self):
        self.assertFalse(policy.check("does_not_exist", mode=policy.MANUAL,
                                     caller=policy.USER_CALLER).allowed)
        self.assertFalse(policy.check(policy.ACTION_READ, mode="chaos",
                                     caller=policy.USER_CALLER).allowed)
        self.assertFalse(policy.check(policy.ACTION_READ, mode=policy.MANUAL, caller="ghost").allowed)

    def test_table_covers_every_action_and_mode(self):
        rows = policy.table()
        self.assertTrue(rows)
        actions = {r["action"] for r in rows}
        self.assertIn(policy.ACTION_APPLY_REVISION, actions)
        self.assertIn(policy.ACTION_NUDGE_DISPATCH, actions)
        modes = {r["mode"] for r in rows}
        self.assertEqual(modes, {policy.MANUAL, policy.ASSISTED, policy.AUTONOMOUS, policy.UNATTENDED})
        for row in rows:
            self.assertIsInstance(row["allowed"], bool)
            self.assertTrue(row["reason"])

    def test_limit_breaches_are_reported_not_silently_ignored(self):
        limits = policy.Limits(max_agents=2, max_parallel_tasks=1)
        self.assertEqual(limits.breaches({"active_agents": 3, "parallel_tasks": 1}), ["active_agents"])
        self.assertEqual(limits.breaches({"active_agents": 2, "parallel_tasks": 1}), [])
        self.assertEqual(limits.breaches({}), [])
        round_tripped = policy.Limits.from_json(limits.to_json())
        self.assertEqual(round_tripped.max_agents, 2)
        self.assertEqual(round_tripped.max_parallel_tasks, 1)


if __name__ == "__main__":
    unittest.main()
