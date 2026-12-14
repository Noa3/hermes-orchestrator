"""One orchestrator for every bot: the pane's reads must reach the chosen profile, not the focused one.

`ctx.rest` always goes to the backend of the chat that is focused (apps/desktop/src/api/plugins.ts,
`pluginRequestScope`), and a plugin cannot point it elsewhere. `host.requestProfile` can reach any profile — but
only JSON-RPC. So the reads exist a second time as ONE read-only verb, `read`, that answers through the very same
GET route table the REST surface is built from (`api.ROUTES`), never through a parallel set of reads.
"""
from __future__ import annotations

import os
import shutil
import tempfile
import unittest

import _support  # noqa: F401  (must be imported first: sets HERMES_ORCHESTRATOR_DATA)
from _support import FakeBoard, two_node_plan

from orchestrator import actions, api, db, rpc, store
from orchestrator.version import RPC_NAMES


class ReadVerb(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-read-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        self.conn = db.connect(create=True)
        self.board = FakeBoard()
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.clear_handles)

        def seed(conn):
            wid = store.ensure_workflow(conn, key="read-me", title="Read me", board="default")["id"]
            store.put_revision(conn, wid, two_node_plan(), base_revision=0, actor="tester")
            return wid
        self.wid = str(db.with_write(seed))

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def read(self, path: str) -> dict:
        return rpc.read_handler({"path": path})

    def test_it_is_registered_as_a_verb(self) -> None:
        self.assertIn("read", RPC_NAMES)
        self.assertIn("read", [name for name, _h, _d in rpc.RPC_METHODS])

    def test_every_get_route_answers_the_same_body_through_read(self) -> None:
        paths = {"/health": "/health", "/status": "/status", "/workflows": "/workflows",
                 "/workflows/{workflow_id}": f"/workflows/{self.wid}",
                 "/workflows/{workflow_id}/validate": f"/workflows/{self.wid}/validate",
                 "/projects": "/projects", "/settings": "/settings", "/policy": "/policy",
                 "/attention": "/attention", "/events": "/events"}
        for template, concrete in paths.items():
            with self.subTest(route=template):
                route = next(r for r in api.ROUTES if r["path"] == template)
                status, body = route["handler"]({}, api.resolve_get(concrete)[1])
                out = self.read(concrete)
                self.assertEqual(out["status"], status, out)
                self.assertEqual(_stable(out["body"]), _stable(body))

    def test_the_query_string_is_passed_through(self) -> None:
        out = self.read(f"/status?workflow_id={self.wid}")
        self.assertEqual(out["status"], 200)
        self.assertEqual([w["workflow_id"] for w in out["body"]["workflows"]], [self.wid])

    def test_an_unknown_path_is_a_404_not_a_crash(self) -> None:
        out = self.read("/no/such/read")
        self.assertEqual(out["status"], 404)
        self.assertFalse(out["ok"])

    def test_it_never_reaches_beyond_the_read_table(self) -> None:
        for path in ("status", "../status", "/status/../../x", "http://evil/status", ""):
            with self.subTest(path=path):
                out = self.read(path)
                self.assertFalse(out["ok"], out)
                self.assertIn(out["status"], (400, 404))

    def test_read_writes_nothing(self) -> None:
        before = self.conn.execute("SELECT COUNT(*) FROM event").fetchone()[0]
        for path in ("/status", f"/workflows/{self.wid}", "/projects", "/attention"):
            self.read(path)
        after = self.conn.execute("SELECT COUNT(*) FROM event").fetchone()[0]
        self.assertEqual(before, after)


def _stable(body):
    """Drop fields that are the time of the read itself, so two reads of the same state compare equal."""
    if isinstance(body, dict):
        return {k: _stable(v) for k, v in body.items()
                if k not in ("generated_at", "read_at", "observed_at", "seen_at", "checked_at")}
    if isinstance(body, list):
        return [_stable(v) for v in body]
    return body


if __name__ == "__main__":
    unittest.main()
