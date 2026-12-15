"""Dry run (REQUIREMENTS 39.4): what a start would do, computed without doing any of it.

What these tests pin:

* the numbers a person reads before starting are counted from the plan, deterministically — waves of
  work that can run together, the critical path, bottlenecks, the worst-case number of attempts;
* the dry run agrees with the real start on who would do each task (a choice made for this revision,
  then the plan) and on what the start would skip (a task nobody owns);
* the permission answer is the start door's own policy check — for a person's click and for an agent;
* and above all: it writes nothing. The whole database is dumped before and after, and must be equal.
"""

import json
import os
import shutil
import tempfile
import unittest

from _support import ActionCase, api, db, dryrun, rpc, tools

PLAN = {
    "nodes": [
        {"id": "start", "type": "task", "title": "Collect the changelog", "assignee": "alice"},
        {"id": "fork", "type": "parallel", "title": "Fork"},
        {"id": "a", "type": "task", "title": "Draft features", "assignee": "bob", "max_automatic_retries": 2},
        {"id": "b", "type": "task", "title": "Draft fixes", "assignee": "carol"},
        {"id": "c", "type": "task", "title": "Merge and polish"},
        {"id": "end", "type": "terminal", "title": "Done"},
    ],
    "edges": [
        {"source": "start", "target": "fork"},
        {"source": "fork", "target": "a"},
        {"source": "fork", "target": "b"},
        {"source": "a", "target": "c"},
        {"source": "b", "target": "c"},
        {"source": "c", "target": "end"},
    ],
}


class DryRunCase(unittest.TestCase):
    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-dryrun-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        db.connect(create=True).close()
        out = json.loads(tools.define_workflow_handler({"key": "notes", "title": "Notes", "graph": PLAN}))
        self.assertTrue(out["ok"], out.get("reason"))
        self.wid = out["workflow_id"]

    def tearDown(self) -> None:
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    def run_dry(self) -> dict:
        out = dryrun.simulate(self.wid)
        self.assertTrue(out["ok"], out)
        return out

    def dump(self) -> str:
        conn = db.connect()
        try:
            return "\n".join(conn.iterdump())
        finally:
            conn.close()

    def sql(self, statement: str, params: tuple = ()) -> None:
        db.with_write(lambda conn: conn.execute(statement, params))


class Shape(DryRunCase):
    def test_waves_put_parallel_work_together_and_skip_control_nodes(self):
        out = self.run_dry()
        self.assertEqual([w["node_ids"] for w in out["waves"]], [["start"], ["a", "b"], ["c"]])
        self.assertEqual([w["runs_at_once"] for w in out["waves"]], [1, 2, 1])

    def test_the_critical_path_is_the_longest_task_chain_and_deterministic(self):
        first = self.run_dry()["critical_path"]
        self.assertEqual(first, ["start", "a", "c"])
        self.assertEqual(self.run_dry()["critical_path"], first)

    def test_bottlenecks_name_the_join_and_the_gate(self):
        kinds = {(b["kind"], tuple(b["node_ids"])) for b in self.run_dry()["bottlenecks"]}
        self.assertIn(("join", ("c",)), kinds)
        self.assertIn(("gate", ("start",)), kinds)

    def test_resources_are_counted_never_guessed(self):
        res = self.run_dry()["resources"]
        self.assertEqual(res["task_nodes"], 4)
        self.assertEqual(res["would_create"], 3, "c has no assignee and would be skipped")
        self.assertEqual(res["skipped_unassigned"], 1)
        self.assertEqual(res["sequential_steps"], 3)
        self.assertEqual(res["max_parallel"], 2)
        # a asks for 2 retries, the policy caps a node at 1: three tasks plus one possible retry.
        self.assertEqual(res["retry_budget"], 1)
        self.assertEqual(res["worst_case_attempts"], 4)
        self.assertIsNone(res["spend_estimate"])
        self.assertEqual(res["model_calls_by_this_dry_run"], 0)


class AgreesWithTheStart(DryRunCase):
    def task(self, out: dict, node_id: str) -> dict:
        return next(t for t in out["tasks"] if t["node_id"] == node_id)

    def test_an_unowned_task_is_a_risk_and_not_created(self):
        out = self.run_dry()
        self.assertFalse(self.task(out, "c")["would_create"])
        risk = next(r for r in out["risks"] if r["code"] == "unassigned")
        self.assertEqual(risk["node_ids"], ["c"])

    def test_a_choice_for_this_revision_wins_and_a_stale_one_does_not(self):
        self.sql("INSERT INTO assignment_choice (workflow_id, node_id, assignee, revision, chosen_by, door,"
                 " state, chosen_at) VALUES (?, 'c', 'dave', 1, 'test', 'ui', 'active', '2026-12-14T00:00:00Z')",
                 (self.wid,))
        self.sql("INSERT INTO assignment_choice (workflow_id, node_id, assignee, revision, chosen_by, door,"
                 " state, chosen_at) VALUES (?, 'a', 'erin', 0, 'test', 'ui', 'active', '2026-12-14T00:00:00Z')",
                 (self.wid,))
        out = self.run_dry()
        c = self.task(out, "c")
        self.assertEqual((c["assignee"], c["assignee_source"]), ("dave", "your choice for this revision"))
        self.assertTrue(c["would_create"])
        a = self.task(out, "a")
        self.assertEqual((a["assignee"], a["assignee_source"]), ("bob", "the plan"))
        self.assertNotIn("unassigned", [r["code"] for r in out["risks"]])

    def test_a_bound_node_already_exists_and_is_not_created_again(self):
        self.sql("INSERT INTO node_task_binding (workflow_id, node_id, kanban_task_id, board, op_id, bound_at)"
                 " VALUES (?, 'start', 't_1', NULL, 'op-1', '2026-12-14T00:00:00Z')", (self.wid,))
        out = self.run_dry()
        start = self.task(out, "start")
        self.assertEqual(start["existing_task"], "t_1")
        self.assertFalse(start["would_create"])
        self.assertEqual(out["resources"]["already_created"], 1)
        self.assertEqual(out["resources"]["would_create"], 2)

    def test_the_parallel_cap_from_the_policy_is_applied_and_flagged(self):
        out = rpc.policy_set_handler({"workflow_id": self.wid, "mode": "manual",
                                      "limits": {"max_parallel_tasks": 1}, "confirmed": True})
        self.assertTrue(out["ok"], out)
        dry = self.run_dry()
        self.assertEqual([w["runs_at_once"] for w in dry["waves"]], [1, 1, 1])
        cap = next(b for b in dry["bottlenecks"] if b["kind"] == "parallel_cap")
        self.assertEqual(cap["node_ids"], ["a", "b"])


class Permissions(DryRunCase):
    def test_manual_a_click_settles_the_policy_and_an_agent_may_not_start(self):
        perms = self.run_dry()["permissions"]
        self.assertEqual(perms["mode"], "manual")
        self.assertTrue(perms["you"]["allowed_by_mode"])
        self.assertIn("explicit_user_confirmation", perms["you"]["settled_by_your_click"])
        self.assertEqual(perms["you"]["still_owed_after_click"], [])
        self.assertTrue(perms["you"]["click_suffices"])
        self.assertFalse(perms["agent"]["may_start_on_its_own"])

    def test_the_overall_answer_names_every_blocker_not_just_the_policy(self):
        # The hermetic host has no Kanban board: the policy would accept the click, but a start would
        # create nothing. The overall answer must say no, and why.
        out = self.run_dry()
        self.assertTrue(out["permissions"]["you"]["click_suffices"])
        self.assertFalse(out["start"]["possible"])
        self.assertIn("no_board", out["start"]["blocked_by"])

    def test_paused_means_nothing_would_start(self):
        self.sql("UPDATE workflow SET status = 'paused' WHERE id = ?", (self.wid,))
        out = self.run_dry()
        self.assertTrue(out["permissions"]["paused"])
        self.assertIn("paused", out["start"]["blocked_by"])
        self.assertIn("paused", [r["code"] for r in out["risks"] if r["severity"] == "error"])

    def test_nothing_left_to_create_is_said_as_such(self):
        for node_id, task_id in (("start", "t_1"), ("a", "t_2"), ("b", "t_3"), ("c", "t_4")):
            self.sql("INSERT INTO node_task_binding (workflow_id, node_id, kanban_task_id, board, op_id,"
                     " bound_at) VALUES (?, ?, ?, NULL, ?, '2026-12-14T00:00:00Z')",
                     (self.wid, node_id, task_id, f"op-{task_id}"))
        out = self.run_dry()
        self.assertEqual(out["resources"]["would_create"], 0)
        self.assertIn("nothing_to_create", out["start"]["blocked_by"])


class WritesNothing(DryRunCase):
    def test_the_database_is_byte_for_byte_unchanged(self):
        before = self.dump()
        self.run_dry()
        self.sql("UPDATE workflow SET status = 'paused' WHERE id = ?", (self.wid,))
        paused_before = self.dump()
        self.run_dry()
        self.assertEqual(self.dump(), paused_before, "a dry run of a paused workflow wrote something")
        self.assertNotEqual(before, paused_before)  # the dump does see writes
        self.assertEqual(self.run_dry()["writes_performed"], [])

    def test_the_http_route_is_a_read_with_honest_status_codes(self):
        route = next(r for r in api.ROUTES if r["path"] == "/workflows/{workflow_id}/dry-run")
        self.assertEqual(route["method"], "GET")
        before = self.dump()
        code, body = route["handler"]({}, {"workflow_id": self.wid})
        self.assertEqual(code, 200)
        self.assertEqual(body["workflow_id"], self.wid)
        self.assertEqual(self.dump(), before)
        code, body = route["handler"]({}, {"workflow_id": "wf_nope"})
        self.assertEqual(code, 404)
        self.assertTrue(body["unknown_workflow"])


class ObservedStatesComeFromTheBoard(ActionCase):
    """The dry run's "observed state" read our projection table, which only an applying sweep writes: on a real
    install, where the worker runs in another process, a card the board shows running or done read as never seen.
    The same trap the closing report fell into (1.0.0); the board is read, nothing is written."""

    def test_a_card_the_board_shows_running_reads_running_although_no_sweep_recorded_it(self) -> None:
        wid = self.make_workflow(bindings={"n1": "t-1"})  # the fake board has t-1 running
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM projection").fetchone()[0], 0)
        before = self.conn.execute("SELECT COUNT(*) FROM event").fetchone()[0]
        rows = {r["node_id"]: r for r in dryrun.simulate(wid)["tasks"]}
        self.assertEqual(rows["n1"]["observed_state"], "running")
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM event").fetchone()[0], before, "a dry run writes nothing")


if __name__ == "__main__":
    unittest.main()
