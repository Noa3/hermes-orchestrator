"""Shared test scaffolding: import the backend package the way the host would, into a scratch home.

The tests never touch a real Hermes install. ``HERMES_ORCHESTRATOR_DATA`` is the documented offline
fallback in ``orchestrator/paths.py``, so pointing it at a temporary directory is the supported way to
run this package with no host present.
"""

from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
import time
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
BACKEND = REPO / "backend"
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

SCRATCH = Path(tempfile.mkdtemp(prefix="hro-tests-"))
os.environ["HERMES_ORCHESTRATOR_DATA"] = str(SCRATCH)
os.environ["HERMES_HOME"] = str(SCRATCH / "home")
# Exercise the offline path even inside Hermes' own venv. Otherwise plugin_storage
# overrides each fixture's directory and all tests share a real profile database.
for host_module in ("plugins.plugin_storage", "hermes_cli", "cron.plugin_api"):
    sys.modules[host_module] = None

from orchestrator import (  # noqa: E402,F401  (re-exported for the test modules)
    actions, api, db, dryrun, events, hooks, idempotency, kanban_view, migrations, model, paths, policy,
    advisor, planning, preflight, reconcile, registry, rpc, settings, store, tools, validate, version,
    diagnostics, lifecycle, revisions, templates, transfer, views, worker_trail,
)


def fresh_connection():
    """Migrate a private database file and hand back an open connection."""
    conn = db.connect(create=True)
    migrations.apply_migrations(conn)
    return conn


def graph(nodes, edges=()):
    """Build a graph from ``(id, type, title)`` triples plus ``(src, dst)`` edge pairs."""
    return model.Graph(nodes=tuple(model.Node(id=n, type=t, title=ti) for n, t, ti in nodes),
                       edges=tuple(model.Edge(source=s, target=d) for s, d in edges))


def two_node_plan():
    """The smallest plan the validator accepts: one task, one terminal."""
    return graph((("n1", "task", "Do the thing"), ("end", "terminal", "Done")), (("n1", "end"),))


class FakeBoard:
    """Stands in for kanban_view's readers and for ctx.dispatch_tool.

    Lives here rather than in one test module because more than one file needs it, and a test importing
    another test module is refused by the import gate (`tests/test_package.py`). `_support` is the
    designated home for shared scaffolding — this is that scaffolding.
    """

    def __init__(self, *, replies=None, tasks=None, boards=("default",), current="default",
                 assignees=("coder",)):
        self.replies = dict(replies or {})
        self.default_reply = {"ok": True, "task_id": "t-9"}
        self.calls: list[tuple[str, dict]] = []
        self.tasks = tasks if tasks is not None else [
            {"id": "t-1", "title": "First", "assignee": "coder", "status": "running",
             "session_id": "sess-1"},
            {"id": "t-2", "title": "Second", "assignee": "coder", "status": "todo",
             "session_id": None},
        ]
        self.links = {}
        self.boards = list(boards)
        self.current = current
        self.assignees = list(assignees)
        #: Comments that really landed, as the host would store them (``task_comments``): the body is
        #: stripped, and the time is the host's epoch. ``comments_readable=False`` makes the presence
        #: check fail like an unopenable board.
        self.comments: list[dict] = []
        self.comments_readable = True

    # --- ctx.dispatch_tool -------------------------------------------------
    def dispatch(self, tool: str, args: dict) -> str:
        self.calls.append((tool, dict(args)))
        reply = self.replies.get(tool, self.default_reply)
        if callable(reply):
            reply = reply(args)
        if tool == "kanban_comment" and isinstance(reply, dict) and not reply.get("error"):
            self.comments.append({"task_id": str(args.get("task_id")),
                                  "body": str(args.get("body") or "").strip(), "at": int(time.time())})
        if isinstance(reply, str):
            return reply
        return json.dumps(reply)

    def tool_args(self, tool: str) -> list[dict]:
        return [a for t, a in self.calls if t == tool]

    def model_kanban_idempotency(self) -> None:
        """Answer ``kanban_create`` the way the host does, instead of with a canned reply.

        ``hermes_cli/kanban_db.py`` ``create_task`` (1186-1193): before inserting, it looks for a
        non-archived task with the same ``idempotency_key`` and returns that id instead of a duplicate.
        ``self.cards`` is the board's truth — one entry per card that really exists — so a test can count
        cards, not calls. A retry that reaches the host is allowed; a second *card* is the failure.
        """
        self.cards: list[dict] = []

        def create(args: dict) -> dict:
            key = args.get("idempotency_key")
            for card in self.cards:
                if key and card["idempotency_key"] == key and card["status"] != "archived":
                    return {"ok": True, "task_id": card["id"], "status": card["status"]}
            card = {"id": f"t-{100 + len(self.cards)}", "idempotency_key": key,
                    "assignee": args.get("assignee"), "status": "ready"}
            self.cards.append(card)
            return {"ok": True, "task_id": card["id"], "status": "ready"}

        self.replies["kanban_create"] = create

    # --- kanban_view readers ----------------------------------------------
    def patch(self, case) -> None:
        for name, replacement in (
                ("task_list", self._task_list), ("parents_by_child", self._parents),
                ("tasks_snapshot", self._snapshot), ("list_boards", self._boards),
                ("current_board", self._current), ("assignee_probe", self._probe),
                ("availability", self._availability), ("comment_present", self._comment_present)):
            case.addCleanup(setattr, kanban_view, name, getattr(kanban_view, name))
            setattr(kanban_view, name, replacement)

    def _task_list(self, *, board=None, status=None, assignee=None, limit=200):
        return {"tasks": list(self.tasks), "total": len(self.tasks), "board": board,
                "limit": limit, "returned": len(self.tasks), "read_at": "now", "gaps": []}

    def _parents(self, task_ids, *, board=None):
        return {"parents": dict(self.links), "gaps": []}

    def _snapshot(self, task_ids, *, board=None):
        ids = [str(t) for t in task_ids]
        found = {t["id"]: dict(t) for t in self.tasks if t["id"] in ids}
        return {"tasks": found, "found": sorted(found), "missing": sorted(set(ids) - set(found)),
                "read_at": "now", "gaps": []}

    def _boards(self):
        return list(self.boards), []

    def _current(self):
        return self.current, [] if self.current else ["no current board"]

    def _probe(self, *, board=None):
        return {"assignees": list(self.assignees), "capabilities": {}, "source": "test",
                "observed_at": "now", "gaps": []}

    def _availability(self):
        return True, "test fake"

    def _comment_present(self, task_id, body, *, since_epoch, board=None):
        if not self.comments_readable:
            return None, ["test fake: the board could not be opened read-only"]
        return any(c["task_id"] == str(task_id) and c["body"] == str(body).strip() and c["at"] >= since_epoch
                   for c in self.comments), []


# The mutation-door fixture: shared, because more than one test module drives actions against one scratch
# database and one fake board (test_actions, test_concurrency), and a test module may not import another.
class ActionCase(unittest.TestCase):
    """One scratch database and one fake board per test, so counts mean what they say."""

    def setUp(self) -> None:
        self._data_dir = tempfile.mkdtemp(prefix="hermes-orchestrator-actions-")
        self._saved_env = os.environ.get("HERMES_ORCHESTRATOR_DATA")
        os.environ["HERMES_ORCHESTRATOR_DATA"] = self._data_dir
        self.conn = db.connect(create=True)
        self.board = FakeBoard()
        self.board.patch(self)
        actions.set_handles(dispatch=self.board.dispatch)
        self.addCleanup(actions.clear_handles)

    def tearDown(self) -> None:
        self.conn.close()
        if self._saved_env is None:
            os.environ.pop("HERMES_ORCHESTRATOR_DATA", None)
        else:
            os.environ["HERMES_ORCHESTRATOR_DATA"] = self._saved_env
        shutil.rmtree(self._data_dir, ignore_errors=True)

    # --- helpers -----------------------------------------------------------
    def make_workflow(self, *, graph=None, board="default", mode="manual", status="draft",
                      bindings=None, revision_kwargs=None, key=None) -> str:
        """Write the fixture through one committed transaction.

        It must not stay open in ``self.conn``: every action opens its own connection and takes
        ``BEGIN IMMEDIATE``, which a held write lock on the same file would block.
        """
        head = graph or two_node_plan()

        def run(conn):
            wid = store.ensure_workflow(conn, key=key or f"wf-{self.id()}", title="Test workflow",
                                        board=board, actor="tester")["id"]
            store.put_revision(conn, wid, head, base_revision=0, actor="tester",
                               **(revision_kwargs or {}))
            if mode != "manual":
                store.set_policy(conn, wid, mode=mode, actor="tester")
            if status != "draft":
                store.set_status(conn, wid, status, reason="test setup", actor="tester")
            for node_id, task_id in (bindings or {}).items():
                conn.execute(
                    "INSERT OR REPLACE INTO node_task_binding (workflow_id, node_id,"
                    " kanban_task_id, board, op_id, bound_at) VALUES (?, ?, ?, ?, 'seed', 'now')",
                    (wid, node_id, task_id, board))
            return wid
        return str(db.with_write(run))

    def pause(self, wid: str, *, reason="user paused") -> None:
        db.with_write(lambda conn: store.set_status(conn, wid, "paused", reason=reason,
                                                    actor="user"))

    def delete_binding(self, wid: str, node_id: str) -> None:
        db.with_write(lambda conn: conn.execute(
            "DELETE FROM node_task_binding WHERE workflow_id = ? AND node_id = ?", (wid, node_id)))

    def decisions(self, wid: str) -> list[dict]:
        return [dict(r) for r in self.conn.execute(
            "SELECT * FROM policy_decision WHERE workflow_id = ? ORDER BY id", (wid,)).fetchall()]

    def events_of(self, type_prefix: str) -> list[dict]:
        return [dict(r) for r in self.conn.execute(
            "SELECT * FROM event WHERE type LIKE ? ORDER BY id", (f"{type_prefix}%",)).fetchall()]

    def attention(self, wid: str) -> list[dict]:
        return [dict(r) for r in self.conn.execute(
            "SELECT * FROM attention WHERE workflow_id = ? ORDER BY id", (wid,)).fetchall()]

    def claim(self, op: str) -> dict | None:
        return idempotency.peek(self.conn, op)

    def node_claim(self, workflow_id: str, node_id: str) -> dict | None:
        """The ledger claim behind the latest create of one node — found through its intent row, because
        the key the host sees is node-scoped (`actions.kanban_create_key`) and is not the ledger's op."""
        row = self.conn.execute(
            "SELECT op_id FROM node_task_intent WHERE workflow_id = ? AND node_id = ?"
            " ORDER BY created_at DESC LIMIT 1", (workflow_id, node_id)).fetchone()
        return idempotency.peek(self.conn, row["op_id"]) if row else None
