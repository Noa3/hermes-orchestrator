"""Phase 2 read models: the agent registry and the read-only board slice (step 6).

Two things are being tested here, and only one of them is "does the code run":

1. The Kanban reader is tested against a **real SQLite file** with a real `tasks` table, with
   `board_path` pointed at it, so the SQL, the column allow-list, the ordering and the filters are
   actually executed. The host's own resolver is deliberately not exercised here (it needs a real
   install); the reader's contract is that it uses whatever path the resolver returns.
2. The registry view is tested for honesty, not for content: whether `hermes_cli` is importable
   depends on the interpreter running the suite, so the assertions hold in both cases.
"""

from __future__ import annotations

import json
import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import mock

from _support import api, kanban_view, model, registry, validate as validate_mod, version, views


def _fake_board(path: Path) -> None:
    """A board with the columns we read AND the columns we must never read."""
    conn = sqlite3.connect(path)
    conn.executescript(
        """
        CREATE TABLE tasks (
            id TEXT PRIMARY KEY, title TEXT, assignee TEXT, status TEXT, priority TEXT,
            created_by TEXT, created_at TEXT, started_at TEXT, completed_at TEXT,
            workspace_kind TEXT, branch_name TEXT, consecutive_failures INTEGER,
            claim_expires INTEGER, worker_pid INTEGER,
            body TEXT, result TEXT, workspace_path TEXT, tenant TEXT, claim_lock TEXT
        );
        """)
    rows = [
        ("t_1", "First", "mica", "blocked", 1, "user", "2026-12-01T10:00:00+00:00", None, None,
         "git", "feat/a", 2, None, None, "secret body", "secret result", "/home/x/private",
         "tenant-1", "lock-token"),
        ("t_2", "Second", "runa", "running", 2, "user", "2026-12-02T10:00:00+00:00", None, None,
         "git", "feat/b", 0, 9_000_000_000, 4242, "b2", "r2", "/home/y/private", "tenant-1", "lock2"),
        ("t_3", "Third", "mica", "done", 3, "user", "2026-12-03T10:00:00+00:00", None, None,
         "git", "feat/c", 0, None, None, "b3", "r3", "/home/z/private", "tenant-1", "lock3"),
    ]
    conn.executemany("INSERT INTO tasks VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", rows)
    conn.commit()
    conn.close()


class BoardReader(unittest.TestCase):
    def setUp(self):
        self._tmp = TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.board = Path(self._tmp.name) / "kanban.db"
        _fake_board(self.board)
        patcher = mock.patch.object(kanban_view, "board_path", return_value=self.board)
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_task_list_reads_only_allow_listed_columns(self):
        page = kanban_view.task_list(limit=10)
        self.assertEqual(page["total"], 3)
        self.assertEqual(page["returned"], 3)
        for row in page["tasks"]:
            for banned in kanban_view.EXCLUDED_COLUMNS:
                self.assertNotIn(banned, row, f"{banned} leaked through the reader")
            self.assertNotIn("worker_pid", row, "the raw pid must be reduced to the derived lease")
            self.assertIn("lease", row)
        self.assertTrue(page["gaps"], "a read must advertise that it is not a subscription")

    def test_filters_ordering_and_limit(self):
        self.assertEqual([t["id"] for t in kanban_view.task_list(status="blocked")["tasks"]], ["t_1"])
        self.assertEqual([t["id"] for t in kanban_view.task_list(assignee="mica")["tasks"]],
                         ["t_3", "t_1"], "created_at DESC, so the newest first")
        capped = kanban_view.task_list(limit=2)
        self.assertEqual(capped["returned"], 2)
        self.assertEqual(capped["total"], 3, "total counts the filter, not the page")
        self.assertEqual(kanban_view.task_list(limit=0)["limit"], 1, "a limit is never zero")
        self.assertEqual(kanban_view.task_list(limit=9999)["limit"], 500, "and never unbounded")

    def test_running_task_lease_is_described_not_held(self):
        row = next(t for t in kanban_view.task_list()["tasks"] if t["id"] == "t_2")
        self.assertEqual(row["status"], "running")
        self.assertIn(row["lease"]["state"], ("held", "expiring", "expired"))
        self.assertNotIn("claim_lock", row["lease"])

    def test_import_preview_is_validated_and_writes_nothing(self):
        view = views.board_view(limit=10)
        self.assertIn("none", view["writes"].lower())
        self.assertTrue(view["ok"], view["gaps"])
        preview = view["import_preview"]
        self.assertEqual([n["id"] for n in preview["nodes"] if n["type"] == "task"],
                         [t_id and f"task-{t_id.replace('_', '-')}"
                          for t_id in [row["id"] for row in view["tasks"]]])
        self.assertEqual(preview["would_bind"]["task-t-1"], "t_1")
        # The preview is the graph the import would store: the board's tasks plus the terminal node the importer
        # adds (a plain pile of tasks has no end, § 7), so V4 is satisfied the same way the import satisfies it.
        self.assertEqual({n["type"] for n in preview["nodes"]}, {"task", "terminal"})
        self.assertEqual([n["id"] for n in preview["nodes"] if n["type"] == "terminal"], ["orchestrator-terminal"])
        rules = {f["rule"] for f in preview["validation"]["errors"]}
        self.assertNotIn("V4", rules)
        jsonable = json.dumps(view)
        self.assertNotIn("secret body", jsonable)
        self.assertNotIn("/home/x/private", jsonable)
        self.assertNotIn("lock-token", jsonable)


class AgentRegistry(unittest.TestCase):
    """Held whether or not this interpreter can import the host package."""

    def test_registry_reports_evidence_and_never_claims_a_worker(self):
        out = registry.registry()
        self.assertIn(out["profiles"]["source"],
                      ("hermes_cli.profiles.list_profiles", "unavailable"))
        self.assertIn(out["run_elsewhere"]["run_elsewhere"], ("present", "missing"))
        self.assertIn("no worker was started", out["channel_note"])
        self.assertTrue(out["gaps"], "a registry read always carries at least one honest caveat")
        for agent in out["agents"]:
            self.assertIsInstance(agent["observed_on_board"], bool)
            self.assertIsInstance(agent["known_profile"], bool)

    def test_view_adds_honesty_and_version(self):
        out = views.agents()
        self.assertEqual(out["plugin_version"], version.VERSION)
        self.assertIn("evidence", out["honesty"])
        self.assertEqual(out["honesty"]["confidence"], "observed")

    def test_profile_agents_falls_back_without_guessing(self):
        boom = mock.patch.object(registry, "_profiles_module",
                                 side_effect=ImportError("no hermes_cli"))
        with boom:
            out = registry.profile_agents()
        self.assertEqual(out["agents"], [])
        self.assertEqual(out["source"], "unavailable")
        self.assertTrue(any("no filesystem fallback" in g for g in out["gaps"]),
                        "refusing to guess the profile layout is the point of this module")


class NodeIdSafety(unittest.TestCase):
    def test_ids_the_validator_accepts(self):
        for raw, want in (("t_4c754aab", "task-t-4c754aab"), ("a b/../c", "task-a-b----c"),
                          ("___", "task-unknown"), ("", "task-unknown"),
                          ("x" * 200, ("task-" + "x" * 200)[:80])):
            self.assertEqual(views._safe_node_id(raw), want)
        node = model.Node(id=views._safe_node_id("weird id/../x"), type="task", title="x")
        graph = model.Graph(nodes=[node], edges=())
        report = validate_mod.validate_graph(graph)
        self.assertNotIn("V1", {f.rule for f in report.errors})


class PhaseTwoRoutes(unittest.TestCase):
    def test_registry_routes_are_declared_and_degradable(self):
        routes = {r["path"]: r for r in api.ROUTES}
        for path in ("/agents", "/board"):
            self.assertIn(path, routes)
            self.assertTrue(routes[path].get("degradable"),
                            f"{path} reads the host and must declare it can answer 503")
            self.assertTrue(routes[path]["summary"])
        surface = api.surface()["routes"]
        flags = {r["path"]: r["degradable"] for r in surface}
        self.assertTrue(flags["/agents"] and flags["/board"])
        self.assertFalse(flags["/status"], "a route over our own data is not degradable")

    def test_board_route_honours_preview_switch(self):
        handler = {r["path"]: r["handler"] for r in api.ROUTES}["/board"]
        _, with_preview = handler({"preview": "1"}, {})
        _, without = handler({"preview": "0"}, {})
        self.assertIn("import_preview", with_preview)
        self.assertNotIn("import_preview", without)


if __name__ == "__main__":
    unittest.main()
