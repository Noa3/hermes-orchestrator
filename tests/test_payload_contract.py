"""The pane's payload types must describe what the backend really returns.

A field declared as a list in `desktop/src/api.ts` but returned as an object type-checks, ships, and crashes the
pane the first time real data reaches it — which is exactly what `DetailPayload.events` did (declared
`EventRow[]`, returned `events_mod.counts`; "d.events.filter is not a function" in the running desktop, 0.5.4).
TypeScript cannot catch that, because it believes the declaration. This test reads the declarations straight
from `api.ts` and holds them against the read models on a scratch database:

* a field declared as a list (`T[]`, `Array<T>`) must come back as a list, and a list must be declared as one;
* a field declared as required must be present.

Only the container shape is compared — enough to stop a `.filter` / `.map` on an object, or a `.total` on a list.
"""
from __future__ import annotations

import os
import re
import shutil
import tempfile
import unittest
from typing import Any

import _support  # noqa: F401  (must be imported first: sets HERMES_ORCHESTRATOR_DATA)
from _support import REPO, FakeBoard, two_node_plan

from orchestrator import actions, db, store, views

API_TS = REPO / "desktop" / "src" / "api.ts"


def declared(type_name: str) -> dict[str, tuple[bool, bool]]:
    """`{field: (is_list, required)}` for the top-level fields of one `export type X = { ... }` block."""
    source = API_TS.read_text(encoding="utf-8")
    match = re.search(rf"export type {type_name} = \{{\n(.*?)\n\}}\n", source, re.S)
    assert match, f"no `export type {type_name} = {{ … }}` block in api.ts"
    fields: dict[str, tuple[bool, bool]] = {}
    for line in match.group(1).splitlines():
        field = re.match(r"^  (\w+)(\??): (.+?)\s*$", line)  # exactly two spaces: top level only
        if not field:
            continue
        name, optional, kind = field.groups()
        kind = re.sub(r"\s*\|\s*null\b|\s*\|\s*undefined\b", "", kind).strip()
        is_list = kind.endswith("[]") or kind.startswith(("Array<", "ReadonlyArray<"))
        fields[name] = (is_list, optional != "?")
    return fields


class PayloadContract(unittest.TestCase):
    def setUp(self) -> None:
        self._dir = tempfile.mkdtemp(prefix="hermes-orchestrator-contract-")
        self._saved = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._dir
        self.conn = db.connect(create=True)
        self.board = FakeBoard()
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.clear_handles)

        def seed(conn):
            wid = store.ensure_workflow(conn, key="contract", title="Contract", board="default",
                                        actor="tester")["id"]
            store.put_revision(conn, wid, two_node_plan(), base_revision=0, actor="tester")
            conn.execute("INSERT INTO node_task_binding (workflow_id, node_id, kanban_task_id, board, op_id,"
                         " bound_at) VALUES (?, 'n1', 't-1', 'default', 'seed', 'now')", (wid,))
            return wid
        self.wid = str(db.with_write(seed))
        actions.create_project(origin=actions.Origin.ui(rpc="project_create", confirmed=True), name="Contract")

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved
        shutil.rmtree(self._dir, ignore_errors=True)

    def assert_matches(self, type_name: str, payload: dict[str, Any]) -> None:
        self.assertIsInstance(payload, dict, type_name)
        self.assertTrue(payload.get("ok", True), f"{type_name}: the read failed: {payload.get('error')}")
        for name, (is_list, required) in declared(type_name).items():
            with self.subTest(payload=type_name, field=name):
                if name not in payload:
                    self.assertFalse(required, f"{type_name}.{name} is declared required but never returned")
                    continue
                value = payload[name]
                if value is None:
                    continue
                if is_list:
                    self.assertIsInstance(value, list,
                                          f"{type_name}.{name} is declared a list but returned {type(value).__name__}")
                else:
                    self.assertNotIsInstance(value, list,
                                             f"{type_name}.{name} is returned as a list but not declared as one")

    def test_workflow_detail(self) -> None:
        self.assert_matches("DetailPayload", views.workflow_detail(self.wid))

    def test_status_and_each_workflow_in_it(self) -> None:
        status = views.status()
        self.assert_matches("StatusPayload", status)
        self.assert_matches("WorkflowSummary", status["workflows"][0])

    def test_events(self) -> None:
        self.assert_matches("EventsPayload", views.events())

    def test_projects(self) -> None:
        self.assert_matches("ProjectsPayload", views.projects())

    def test_the_parser_sees_the_field_that_broke(self) -> None:
        # Guard on the guard: if the parser stopped reading api.ts, every check above would pass vacuously.
        fields = declared("DetailPayload")
        self.assertIn("events", fields)
        self.assertGreater(len(fields), 10)


if __name__ == "__main__":
    unittest.main()
