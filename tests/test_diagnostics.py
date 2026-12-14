"""The diagnostics bundle says what a support case needs and leaves out what a person would not share."""

from __future__ import annotations

import json
import os
import shutil
import tempfile
import unittest

from _support import actions, db, diagnostics, store


class DiagnosticsBundle(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-diag-", dir=os.path.expanduser("~"))
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        db.connect(create=True).close()
        ui = actions.Origin.ui(rpc="test", confirmed=True)
        self.secret_prompt = "SECRET-PROMPT-TEXT do not share"
        graph = {"nodes": [{"id": "a", "type": "task", "title": "Write", "prompt": self.secret_prompt},
                           {"id": "end", "type": "terminal", "title": "Done"}],
                 "edges": [{"source": "a", "target": "end"}]}
        self.wf = actions.define_workflow(origin=ui, key="diag", graph=graph)["workflow_id"]
        # One problem in the log, as a failed kanban_create records it (actions.py writes this type).
        from _support import events
        self.long_reason = "kanban_create failed: board locked " + "x" * 400
        db.with_write(lambda conn: events.append_event(conn, source="tool", type="orchestrator.task.create_failed",
                                                       workflow_id=self.wf, reason=self.long_reason))

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def test_versions_counts_probes_and_problems_are_in_it(self) -> None:
        out = diagnostics.bundle()
        self.assertTrue(out["ok"], out)
        self.assertEqual(out["format"], "hermes-orchestrator.diagnostics")
        self.assertIn("hermes-orchestrator", out["versions"]["plugin"])
        self.assertIsInstance(out["versions"]["schema"], int)
        self.assertEqual(out["data"]["rows"]["workflow"], 1)
        self.assertGreater(out["data"]["database_bytes"], 0)
        self.assertTrue(out["probes"])
        self.assertIn("emergency", out)
        [problem] = out["recent_problems"]
        self.assertEqual(problem["type"], "orchestrator.task.create_failed")
        self.assertEqual(problem["reason"], self.long_reason[:200])

    def test_it_leaves_out_content_and_hides_the_home_directory(self) -> None:
        out = diagnostics.bundle()
        text = json.dumps(out)
        self.assertNotIn(self.secret_prompt, text)
        self.assertTrue(out["data"]["directory"].startswith("~"), out["data"]["directory"])
        self.assertNotIn(os.path.expanduser("~") + os.sep, text)
        for p in out["recent_problems"]:
            self.assertLessEqual(len(p["reason"]), 200)
            self.assertEqual(set(p), {"event", "type", "at", "workflow_id", "reason"})

    def test_the_route_answers_it(self) -> None:
        from _support import api
        route, path, query = api.resolve_get("/diagnostics")
        status, body = route["handler"](query, path)
        self.assertEqual(status, 200)
        self.assertEqual(body["format"], "hermes-orchestrator.diagnostics")


if __name__ == "__main__":
    unittest.main()
