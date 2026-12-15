"""Workflow templates (REQUIREMENTS 38.30): a few built in, and your own — a plan's graph saved under a name, one JSON
file per template in the data directory, so it can be copied to another bot by hand. Saving and deleting are
confirmed writes with an audit event; a template passes the Validator when it is saved; using one only fills the
"New workflow" form, so nothing is stored until the person sends that form."""

from __future__ import annotations

import json
import os
import shutil
import tempfile
import unittest

from _support import FakeBoard, actions, api, db, events, paths, rpc, templates

UI = actions.Origin.ui(rpc="test", confirmed=True)
PLAN = {"nodes": [{"id": "a", "type": "task", "title": "Write", "assignee": "coder"},
                  {"id": "end", "type": "terminal", "title": "Done"}],
        "edges": [{"source": "a", "target": "end"}]}


class Templates(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-templates-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        db.connect(create=True).close()
        self.board = FakeBoard(assignees=("coder",), tasks=[])
        self.board.patch(self)
        self.wid = actions.define_workflow(origin=UI, key="notes", graph=PLAN, title="Release notes")["workflow_id"]

    def tearDown(self) -> None:
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def test_built_in_templates_are_listed_and_every_one_validates(self) -> None:
        out = templates.list_templates()
        builtin = [t for t in out["templates"] if t["builtin"]]
        self.assertGreaterEqual(len(builtin), 4)
        from _support import model, validate
        for t in builtin:
            report = validate.validate_graph(model.Graph.from_dict(t["graph"]))
            self.assertTrue(report.ok, (t["id"], [f.message for f in report.errors]))

    def test_saving_a_plan_as_a_template_writes_one_file_and_an_event(self) -> None:
        out = templates.save_template(origin=UI, workflow_id=self.wid, name="Notes flow", description="two steps")
        self.assertTrue(out["ok"], out.get("reason"))
        tid = out["effect"]["template_id"]
        files = list((paths.data_dir() / templates.TEMPLATE_DIR).glob("*.json"))
        self.assertEqual([f.stem for f in files], [tid])
        stored = json.loads(files[0].read_text(encoding="utf-8-sig"))
        self.assertEqual((stored["name"], stored["graph"]["nodes"][0]["title"]), ("Notes flow", "Write"))
        listed = [t for t in templates.list_templates()["templates"] if not t["builtin"]]
        self.assertEqual([t["name"] for t in listed], ["Notes flow"])
        conn = db.connect()
        try:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM event WHERE type = 'template.saved'").fetchone()[0], 1)
        finally:
            conn.close()

    def test_without_a_confirmation_or_with_a_broken_graph_nothing_is_written(self) -> None:
        refused = templates.save_template(origin=actions.Origin.ui(rpc="test"), workflow_id=self.wid, name="x")
        self.assertFalse(refused["ok"])
        broken = templates.save_template(origin=UI, graph={"nodes": [{"id": "a", "type": "task", "title": "A"}],
                                                           "edges": [{"source": "a", "target": "nowhere"}]}, name="bad")
        self.assertFalse(broken["ok"])
        self.assertFalse((paths.data_dir() / templates.TEMPLATE_DIR).exists()
                         and any((paths.data_dir() / templates.TEMPLATE_DIR).iterdir()))

    def test_deleting_removes_the_file_and_a_built_in_cannot_be_deleted(self) -> None:
        tid = templates.save_template(origin=UI, workflow_id=self.wid, name="Gone soon")["effect"]["template_id"]
        self.assertTrue(templates.delete_template(origin=UI, template_id=tid)["ok"])
        self.assertEqual([t for t in templates.list_templates()["templates"] if not t["builtin"]], [])
        builtin = templates.list_templates()["templates"][0]["id"]
        self.assertFalse(templates.delete_template(origin=UI, template_id=builtin)["ok"])
        self.assertFalse(templates.delete_template(origin=UI, template_id="../../etc/passwd")["ok"])

    def test_the_doors(self) -> None:
        route, path, query = api.resolve_get("/templates")
        status, body = route["handler"](query, path)
        self.assertEqual(status, 200)
        self.assertTrue(body["templates"])
        saved = rpc.template_save_handler({"workflow_id": self.wid, "name": "Via RPC", "confirmed": True})
        self.assertTrue(saved["ok"], saved)
        self.assertFalse(rpc.template_save_handler({"workflow_id": self.wid, "name": "No click"})["ok"])
        gone = rpc.template_delete_handler({"template_id": saved["effect"]["template_id"], "confirmed": True})
        self.assertTrue(gone["ok"], gone)


if __name__ == "__main__":
    unittest.main()
