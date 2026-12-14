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


Field = tuple[bool, bool, str]  # (is_list, required, the declared type with null/undefined removed)


def _fields(body: str, *, indent: str) -> dict[str, Field]:
    fields: dict[str, Field] = {}
    for line in body.splitlines():
        field = re.match(rf"^{indent}(\w+)(\??): (.+?)\s*$", line)  # one indent level only
        if not field:
            continue
        name, optional, kind = field.groups()
        fields[name] = _field(optional, kind)
    return fields


def _field(optional: str, kind: str) -> Field:
    kind = re.sub(r"\s*\|\s*null\b|\s*\|\s*undefined\b", "", kind).strip()
    is_list = kind.endswith("[]") or kind.startswith(("Array<", "ReadonlyArray<"))
    return is_list, optional != "?", kind


def inline_fields(kind: str) -> dict[str, Field] | None:
    """The fields of a one-line inline object type (`{ a: X; b?: Y }`), or None for anything else."""
    if not (kind.startswith("{") and kind.endswith("}")) or "{" in kind[1:-1]:
        return None
    fields: dict[str, Field] = {}
    for part in kind[1:-1].split(";"):
        field = re.match(r"^\s*(\w+)(\??): (.+?)\s*$", part)
        if field:
            name, optional, inner = field.groups()
            fields[name] = _field(optional, inner)
    return fields


def declared(type_name: str) -> dict[str, Field]:
    """`{field: (is_list, required, kind)}` for the top-level fields of one `export type X = { ... }` block."""
    source = API_TS.read_text(encoding="utf-8-sig")
    match = re.search(rf"export type {type_name} = \{{\n(.*?)\n\}}\n", source, re.S)
    assert match, f"no `export type {type_name} = {{ … }}` block in api.ts"
    return _fields(match.group(1), indent="  ")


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
        self.assert_fields(type_name, declared(type_name), payload)

    def assert_fields(self, where: str, fields: dict[str, Field], payload: dict[str, Any]) -> None:
        for name, (is_list, required, kind) in fields.items():
            with self.subTest(payload=where, field=name):
                if name not in payload:
                    self.assertFalse(required, f"{where}.{name} is declared required but never returned")
                    continue
                value = payload[name]
                if value is None:
                    continue
                if is_list:
                    self.assertIsInstance(value, list,
                                          f"{where}.{name} is declared a list but returned {type(value).__name__}")
                    continue
                self.assertNotIsInstance(value, list,
                                         f"{where}.{name} is returned as a list but not declared as one")
                if kind == "Record<string, number>":
                    self.assertIsInstance(value, dict, f"{where}.{name}")
                    wrong = {k: type(v).__name__ for k, v in value.items()
                             if isinstance(v, bool) or not isinstance(v, (int, float))}
                    self.assertFalse(wrong, f"{where}.{name} is declared Record<string, number> but holds {wrong}")
                nested = inline_fields(kind)
                if nested is not None:
                    self.assertIsInstance(value, dict, f"{where}.{name} is declared an object")
                    self.assert_fields(f"{where}.{name}", nested, value)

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

    def test_the_parser_sees_the_fields_that_broke(self) -> None:
        # Guard on the guard: if the parser stopped reading api.ts, every check above would pass vacuously.
        fields = declared("DetailPayload")
        self.assertIn("events", fields)
        self.assertGreater(len(fields), 10)
        # kanban_now is an inline object; its `tasks` must be looked into, or a wrong value type slips by.
        nested = inline_fields(declared("StatusPayload")["kanban_now"][2])
        self.assertIsNotNone(nested)
        self.assertIn("tasks", nested or {})

    def test_status_reads_a_bound_card(self) -> None:
        # Without a bound card on the board, kanban_now.tasks is empty and its value type goes unchecked.
        self.assertIn("t-1", views.status()["kanban_now"]["tasks"])


if __name__ == "__main__":
    unittest.main()
