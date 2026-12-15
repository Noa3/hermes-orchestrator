"""Acceptance and the closing report (1.0.0 R9; REQUIREMENTS A17, HP.15).

A person records whether the end result is right: *accepted*, or *changes needed* with a note. It is a human
statement and is stored and shown as one — never inferred from the board, never made by an agent (there is no tool
for it). Completing a workflow returns a closing report built from records only: the goal, every step with its bot,
state and measured times, the recoveries, what stays open, and the verdict."""

from __future__ import annotations

import json
import unittest

from _support import ActionCase, actions, db, migrations, rpc, tools, version, views
from orchestrator.actions import Origin

UI = Origin.ui(rpc="test", confirmed=True)
PLAN = {"nodes": [{"id": "write", "type": "task", "title": "Write", "assignee": "coder",
                   "acceptance": ["covers install"]},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "write", "target": "end"}]}


class Verdict(ActionCase):

    def setUp(self) -> None:
        super().setUp()
        self.wid = actions.define_workflow(origin=UI, key="verdict", graph=PLAN)["workflow_id"]

    def test_the_schema_has_a_table_for_it(self) -> None:
        self.assertGreaterEqual(migrations.LATEST_VERSION, 7)
        cols = {r[1] for r in self.conn.execute("PRAGMA table_info(acceptance)")}
        self.assertTrue({"workflow_id", "verdict", "note", "decided_by", "door", "decided_at", "revision"} <= cols, cols)

    def test_a_person_accepts_and_the_record_says_a_person_said_it(self) -> None:
        out = rpc.record_verdict_handler({"workflow_id": self.wid, "verdict": "accepted", "confirmed": True})
        self.assertTrue(out["ok"], out)
        self.assertEqual(out["action"], "record_verdict")
        verdict = views.workflow_detail(self.wid)["verdict"]
        self.assertEqual((verdict["verdict"], verdict["door"], verdict["revision"]), ("accepted", "ui", 1))
        self.assertIn("a person", verdict["basis"])
        self.assertEqual(len(self.events_of("orchestrator.verdict.recorded")), 1)

    def test_changes_needed_needs_a_note_and_keeps_it(self) -> None:
        refused = rpc.record_verdict_handler({"workflow_id": self.wid, "verdict": "changes_needed", "confirmed": True})
        self.assertFalse(refused["ok"])
        self.assertIn("note", refused["reason"])
        out = rpc.record_verdict_handler({"workflow_id": self.wid, "verdict": "changes_needed", "confirmed": True,
                                          "note": "The install section is missing."})
        self.assertTrue(out["ok"], out)
        self.assertEqual(views.workflow_detail(self.wid)["verdict"]["note"], "The install section is missing.")

    def test_the_latest_verdict_counts_and_the_earlier_ones_stay_in_the_history(self) -> None:
        rpc.record_verdict_handler({"workflow_id": self.wid, "verdict": "changes_needed", "note": "x", "confirmed": True})
        rpc.record_verdict_handler({"workflow_id": self.wid, "verdict": "accepted", "confirmed": True})
        detail = views.workflow_detail(self.wid)
        self.assertEqual(detail["verdict"]["verdict"], "accepted")
        self.assertEqual([v["verdict"] for v in detail["verdict_history"]], ["accepted", "changes_needed"])

    def test_without_the_literal_confirmation_nothing_is_recorded(self) -> None:
        for params in ({}, {"confirmed": "true"}, {"confirmed": 1}):
            out = rpc.record_verdict_handler({"workflow_id": self.wid, "verdict": "accepted", **params})
            self.assertFalse(out["ok"], params)
        self.assertIsNone(views.workflow_detail(self.wid)["verdict"])

    def test_an_unknown_verdict_or_workflow_is_refused(self) -> None:
        self.assertFalse(rpc.record_verdict_handler({"workflow_id": self.wid, "verdict": "great", "confirmed": True})["ok"])
        self.assertFalse(rpc.record_verdict_handler({"workflow_id": "wf_none", "verdict": "accepted", "confirmed": True})["ok"])

    def test_no_agent_tool_can_accept_work(self) -> None:
        self.assertFalse(any("verdict" in name or "accept" in name for name in version.TOOL_NAMES))
        self.assertFalse(any("verdict" in name or "accept" in name for name, _s, _h in tools.TOOLS))


class ClosingReport(ActionCase):

    def setUp(self) -> None:
        super().setUp()
        self.board.model_kanban_idempotency()
        self.wid = actions.define_workflow(origin=UI, key="report", graph=PLAN)["workflow_id"]
        actions.create_tasks(self.wid, origin=UI, node_ids=["write"], assignees={"write": "coder"})

    def test_completing_returns_a_report_built_from_records(self) -> None:
        rpc.record_verdict_handler({"workflow_id": self.wid, "verdict": "accepted", "confirmed": True})
        out = actions.complete_workflow(origin=UI, workflow_id=self.wid)
        self.assertTrue(out["ok"], out)
        report = out["effect"]["report"]
        json.dumps(report)  # it crosses the gateway
        self.assertEqual(report["workflow_id"], self.wid)
        step = report["steps"][0]
        self.assertEqual((step["node_id"], step["title"], step["assignee"]), ("write", "Write", "coder"))
        self.assertEqual(step["acceptance"], ["covers install"])
        self.assertIn("kanban_task_id", step)
        self.assertEqual(report["verdict"]["verdict"], "accepted")
        self.assertEqual(report["recoveries"], 0)
        self.assertIn("records", report["basis"])

    def test_a_step_the_board_finished_reads_done_although_no_sweep_recorded_it(self) -> None:
        # In a real install the dispatcher and the worker run elsewhere; our projection table is written only by an
        # applying sweep. Seen on alpha's real database: completed plans reported "0/1 steps done".
        tid = self.board.cards[0]["id"]
        self.board.tasks.append({"id": tid, "title": "Write", "assignee": "coder", "status": "done", "session_id": None,
                                 "started_at": 1765790000, "completed_at": 1765790600})
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM projection WHERE workflow_id = ? AND derived_state = 'done'",
                                           (self.wid,)).fetchone()[0], 0, "precondition: nothing recorded it")
        report = views.closing_report(self.wid)
        self.assertEqual((report["steps"][0]["state"], report["done"], report["total"]), ("done", 1, 1))
        self.assertEqual(report["steps"][0]["started_at"][:4], "2025")

    def test_the_report_is_also_a_read(self) -> None:
        report = views.closing_report(self.wid)
        self.assertTrue(report["ok"])
        self.assertIsNone(report["verdict"], "no verdict yet is said as none, never as accepted")
        self.assertEqual(report["open_items"], 0)


if __name__ == "__main__":
    unittest.main()
