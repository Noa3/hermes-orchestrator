#!/usr/bin/env python3
"""Serve the Orchestrator pane against this repository's real backend code, for the browser harness.

The pane in Hermes Desktop talks to two doors: ``ctx.rest`` → our GET routes, and ``host.request`` → our
JSON-RPC verbs. This server answers both from the *real* handlers — ``orchestrator.api.ROUTES`` and
``orchestrator.rpc.RPC_METHODS`` — on a scratch database, so a click in the harness runs exactly the code the
gateway runs. Only the outside world is stood in for, and says so:

* the Kanban board — an in-memory board with the read shapes of ``kanban_view`` and the reply shapes of the
  host's own Kanban tools (``tools/kanban_tools.py``: ``_ok`` for writes); the harness moves cards with
  ``POST /__board``, as Hermes' dispatcher and a worker would;
* the host's profile list — a fixed set of names;
* the host's session methods (``session.*``, ``prompt.submit``) — recorded, never executed: nothing here
  starts a model.

It also serves the harness files under ``/`` (index.html, the stand-in SDK, the shipped ``plugin.js``).

Usage (normally started by ``desktop/harness/run.mjs``):
    python3 tools/pane_server.py --port 8765 --static desktop/harness/dist --seed studio
"""
from __future__ import annotations

import argparse
import json
import mimetypes
import os
import sys
import sqlite3
import tempfile
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

REPO = Path(__file__).resolve().parent.parent
os.environ.setdefault("HERMES_ORCHESTRATOR_DATA", tempfile.mkdtemp(prefix="hermes-orchestrator-pane-"))
sys.path.insert(0, str(REPO / "backend"))

from orchestrator import actions, api, db, kanban_view, registry, rpc, worker_trail  # noqa: E402
from orchestrator.version import PLUGIN_ID  # noqa: E402

API_PREFIX = f"/api/plugins/{PLUGIN_ID}"
PROFILES = ("alpha", "code", "mica", "runa", "vela")


class Board:
    """An in-memory Kanban board, read through the same function names ``kanban_view`` exports."""

    def __init__(self) -> None:
        self.tasks: list[dict[str, Any]] = []
        self.links: dict[str, list[str]] = {}
        self.comments: list[dict[str, Any]] = []
        self.calls: list[dict[str, Any]] = []

    # --- reads (kanban_view) ----------------------------------------------------------------------------
    @staticmethod
    def _row(task: dict[str, Any]) -> dict[str, Any]:
        """A card as the real reader returns it: through ``kanban_view._shape`` itself (derived ``lease``,
        no ``worker_pid``), so the pane sees exactly the shape a real board produces."""
        return kanban_view._shape({k: v for k, v in task.items() if not k.startswith("_")})  # type: ignore[arg-type]

    def task_list(self, *, board=None, status=None, assignee=None, limit=200):
        rows = [t for t in self.tasks if (status is None or t["status"] == status)
                and (assignee is None or t["assignee"] == assignee)][: int(limit or 200)]
        return {"tasks": [self._row(t) for t in rows], "total": len(self.tasks), "board": board or "default",
                "limit": limit, "returned": len(rows), "read_at": "harness", "gaps": []}

    def tasks_snapshot(self, task_ids, *, board=None):
        ids = [str(t) for t in task_ids]
        found = {t["id"]: {**self._row(t), "run": self._run_now(t)} for t in self.tasks if t["id"] in ids}
        # The real reader always appends this note (kanban_view.tasks_snapshot); the pane must not read it as
        # a failure, so the stand-in says it too.
        return {"tasks": found, "found": sorted(found), "missing": sorted(set(ids) - set(found)),
                "read_at": "harness", "gaps": ["state is a read, not a subscription; the next render reads again"],
                "run_gaps": []}

    @staticmethod
    def _run_now(task: dict[str, Any]) -> dict[str, Any] | None:
        """The card's current run in ``kanban_view._current_runs``' shape, from what ``move`` recorded."""
        run = task.get("_run")
        return dict(run, read_at_epoch=int(time.time())) if run else None

    def _current_runs(self, board, task_ids):
        """``kanban_view._current_runs``' shape for the worker trail: the cards' latest runs."""
        wanted = {str(t) for t in task_ids}
        return {t["id"]: self._run_now(t) for t in self.tasks if t["id"] in wanted and t.get("_run")}, []

    def card_runs(self, board, task_ids):
        """``kanban_view.card_runs``' shape: every attempt of each card, oldest first (kept in ``_runs`` by move)."""
        wanted = {str(t) for t in task_ids}
        out = {}
        for t in self.tasks:
            if t["id"] in wanted and t.get("_runs"):
                out[t["id"]] = [{"run_id": r["run_id"], "attempt": r["attempt"], "status": r["status"],
                                 "profile": r["profile"], "started_at": r["started_at"], "ended_at": r["ended_at"],
                                 "outcome": r["outcome"]} for r in t["_runs"]]
        return out, []

    def parents_by_child(self, task_ids, *, board=None):
        return {"parents": {k: v for k, v in self.links.items() if k in {str(t) for t in task_ids}}, "gaps": []}

    def list_boards(self):
        return ["default"], []

    def current_board(self):
        return "default", []

    def assignee_probe(self, *, board=None):
        seen = sorted({t["assignee"] for t in self.tasks if t.get("assignee")})
        return {"assignees": seen, "capabilities": {}, "source": "harness board", "observed_at": "harness",
                "gaps": []}

    def availability(self):
        return True, "harness board"

    def status_counts(self, *, board=None):
        counts: dict[str, int] = {}
        for t in self.tasks:
            counts[t["status"]] = counts.get(t["status"], 0) + 1
        return {"counts": counts, "board": board or "default", "gaps": []}

    def comment_present(self, task_id, body, *, since_epoch, board=None):
        return any(c["task_id"] == str(task_id) and c["body"] == str(body).strip() for c in self.comments), []

    # --- writes (ctx.dispatch_tool, the host's reply shapes) -----------------------------------------------
    def dispatch(self, tool: str, args: dict[str, Any]) -> str:
        self.calls.append({"tool": tool, "args": dict(args)})
        if tool == "kanban_create":
            key = args.get("idempotency_key")
            for t in self.tasks:
                if key and t.get("_key") == key:
                    return json.dumps({"ok": True, "task_id": t["id"], "status": t["status"]})
            task = {"id": f"t_{len(self.tasks) + 1:04d}", "title": str(args.get("title") or ""),
                    "assignee": args.get("assignee"), "status": "ready" if not args.get("parents") else "todo",
                    "priority": 0, "created_by": PLUGIN_ID, "created_at": 0, "started_at": None,
                    "completed_at": None, "workspace_kind": "scratch", "branch_name": None,
                    "consecutive_failures": 0, "claim_expires": None, "worker_pid": None, "session_id": None,
                    "block_kind": None, "_key": key}
            self.tasks.append(task)
            if args.get("parents"):
                self.links[task["id"]] = list(args["parents"])
            return json.dumps({"ok": True, "task_id": task["id"], "status": task["status"]})
        if tool == "kanban_comment":
            self.comments.append({"task_id": str(args.get("task_id")), "body": str(args.get("body") or "").strip()})
            return json.dumps({"ok": True, "task_id": args.get("task_id"), "comment_id": len(self.comments)})
        if tool == "kanban_list":
            return json.dumps({"tasks": [], "count": 0, "limit": 1, "truncated": False})
        if tool == "kanban_unblock":
            # As Hermes' unblock_task: only a blocked card moves (to ready), with its failure counter reset;
            # anything else is the handler's own refusal text.
            for t in self.tasks:
                if t["id"] == str(args.get("task_id")) and t["status"] == "blocked":
                    t.update(status="ready", consecutive_failures=0, block_kind=None)
                    return json.dumps({"ok": True, "task_id": t["id"], "status": "ready"})
            return json.dumps({"error": f"could not unblock {args.get('task_id')} (not blocked or unknown)"})
        return json.dumps({"ok": True, "task_id": args.get("task_id")})

    def move(self, task_id: str, status: str, block_kind: str | None = None) -> bool:
        """Move a card as Hermes would: ``running`` claims a new attempt whose worker session is admitted at once,
        and leaving ``running`` ends it with the outcome the host records for that status."""
        now = int(time.time())
        for t in self.tasks:
            if t["id"] == task_id:
                run = t.get("_run")
                if status == "running":
                    attempt = (run["attempt"] + 1) if run else 1
                    # Hermes sets tasks.started_at at the first claim and keeps it (kanban_db.py COALESCE).
                    t["started_at"] = t.get("started_at") or now
                    t["_run"] = {"run_id": attempt, "attempt": attempt, "status": "running",
                                 "profile": t.get("assignee"), "started_at": now, "last_heartbeat_at": now,
                                 "ended_at": None, "outcome": None,
                                 "session_id": f"local-harness-{task_id}-{attempt}"}
                    t.setdefault("_runs", []).append(t["_run"])
                    # A card created during the run gets a worker session store too, as a real claim would.
                    if t.get("assignee"):
                        seed_worker_sessions(str(t["assignee"]), [t["_run"]["session_id"]])
                elif run and run["status"] == "running":
                    outcome = {"done": "completed", "blocked": "blocked"}.get(status, "reclaimed")
                    # Never before it began: the replay orders by these times (a run starts after its card).
                    t["_run"] = dict(run, status=status, ended_at=now, outcome=outcome)
                    t["_runs"][-1] = t["_run"]
                if status == "done":
                    t["completed_at"] = now
                # Hermes' block routing records which kind of stop it is; any other move clears it.
                t["block_kind"] = block_kind if status == "blocked" else None
                t["status"] = status
                return True
        return False


BOARD = Board()
#: Reads to slow down, by a substring of their path: seconds (set through `POST /__delay`).
DELAYS: dict[str, float] = {}
HOST_CALLS: list[dict[str, Any]] = []
WORKER_HOMES = Path(tempfile.mkdtemp(prefix="hermes-orchestrator-workers-"))


def seed_worker_sessions(profile: str, session_ids: list[str]) -> None:
    """A worker profile's session store with the columns the trail reads, holding what a real worker's would:
    tool calls WITH arguments and results — so a check can see that only the names reach the screen."""
    home = WORKER_HOMES / profile
    home.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(home / "state.db")
    conn.execute("CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT NOT NULL,"
                 " role TEXT NOT NULL, content TEXT, tool_call_id TEXT, tool_calls TEXT, tool_name TEXT,"
                 " timestamp REAL NOT NULL)")
    for session in session_ids:
        call = lambda i, n, a: {"id": i, "type": "function", "function": {"name": n, "arguments": a}}  # noqa: E731
        rows = [
            ("assistant", None, None, json.dumps([call("c1", "read_file", '{"path": "/home/someone/secret-plan.md"}')]), None),
            ("tool", "SECRET FILE BODY", "c1", None, "read_file"),
            ("assistant", None, None, json.dumps([call("c2", "terminal", '{"command": "make secret-target"}')]), None),
        ]
        # A worker that read a file two minutes ago and has been in the terminal since one minute ago.
        start = time.time() - 120
        conn.executemany("INSERT INTO messages (session_id, role, content, tool_call_id, tool_calls, tool_name,"
                         " timestamp) VALUES (?, ?, ?, ?, ?, ?, ?)",
                         [(session, *row, start + 60 * i) for i, row in enumerate(rows)])
    conn.commit()
    conn.close()


def install_fakes() -> None:
    for name in ("task_list", "tasks_snapshot", "parents_by_child", "list_boards", "current_board",
                 "assignee_probe", "availability", "status_counts", "comment_present", "_current_runs",
                 "card_runs"):
        setattr(kanban_view, name, getattr(BOARD, name))
    # Worker profiles live in a scratch root; the trail reads their state.db for real (seed_worker_sessions).
    worker_trail._profile_home = lambda profile: WORKER_HOMES / str(profile)
    registry.profile_agents = lambda: {
        "agents": [{"name": p, "gateway_running": p == "alpha", "model": "harness-model"} for p in PROFILES],
        "source": "harness profile list", "gaps": []}
    actions.set_handles(dispatch=BOARD.dispatch)


def seed_studio() -> dict[str, Any]:
    """One project with a plan of four tasks — split, two parallel branches, merge, review — two of them
    started, one finished: the shape every studio panel has to agree on."""
    ui = actions.Origin.ui(rpc="harness", confirmed=True)
    project = actions.create_project(origin=ui, name="Release notes 0.5",
                                     goal="Write user-facing release notes for the 0.5 line from CHANGELOG.md")
    project_id = (project.get("effect") or {}).get("project_id")
    graph = {"nodes": [
        {"id": "plan", "type": "task", "title": "Plan the notes", "assignee": "alpha",
         "prompt": "Outline the release notes.", "phase": "Research",
         "summary": "Decide which changes belong in the notes and in what order.",
         "acceptance": ["every 0.5 entry of CHANGELOG.md is either listed or left out on purpose"],
         "expected_result": "An outline in notes/outline.md"},
        {"id": "fan", "type": "parallel", "title": "fan out"},
        {"id": "features", "type": "task", "title": "Write the feature section", "assignee": "runa",
         "phase": "Writing", "summary": "Describe the new features for people who use the plugin.",
         "acceptance": ["one paragraph per feature", "no internal names"]},
        {"id": "fixes", "type": "task", "title": "Write the fixes section", "assignee": "mica", "phase": "Writing",
         "summary": "List the fixes a person would notice."},
        {"id": "join", "type": "merge", "title": "join"},
        {"id": "review", "type": "review", "title": "Review the notes", "assignee": "vela", "phase": "Review",
         "acceptance": ["the notes match CHANGELOG.md", "they read well in English"]},
        {"id": "end", "type": "terminal", "title": "Done"},
    ], "edges": [
        {"source": "plan", "target": "fan"}, {"source": "fan", "target": "features"},
        {"source": "fan", "target": "fixes"}, {"source": "features", "target": "join"},
        {"source": "fixes", "target": "join"}, {"source": "join", "target": "review"},
        {"source": "review", "target": "end"},
    ]}
    defined = actions.define_workflow(origin=ui, key="release-notes-0.5", title="Release notes 0.5",
                                      graph=graph, board="default", project_id=project_id)
    wid = defined["workflow_id"]
    actions.create_tasks(wid, origin=ui, node_ids=["plan"], assignees={"plan": "alpha"})
    BOARD.move(BOARD.tasks[0]["id"], "running")  # the host's path: claimed, then completed
    BOARD.move(BOARD.tasks[0]["id"], "done")
    actions.create_tasks(wid, origin=ui, node_ids=["features"], assignees={"features": "runa"})
    BOARD.move(BOARD.tasks[1]["id"], "running")
    # What the gateway's Kanban hooks would have recorded on the way there, through the real hook handlers
    # (hooks.make_handler is what register_all hands to ctx.register_hook): the replay folds exactly these.
    from orchestrator import hooks
    plan_card, feature_card = BOARD.tasks[0]["id"], BOARD.tasks[1]["id"]
    hooks.make_handler("kanban_task_claimed")(task_id=plan_card, board="default", assignee="alpha")
    hooks.make_handler("on_kanban_worker_spawned")(task_id=plan_card, board="default", worker_pid=4242)
    hooks.make_handler("kanban_task_completed")(task_id=plan_card, board="default", summary="outline written")
    hooks.make_handler("kanban_task_claimed")(task_id=feature_card, board="default", assignee="runa")
    return {"project_id": project_id, "workflow_id": wid, "cards": [t["id"] for t in BOARD.tasks]}


SEEDS = {"studio": seed_studio, "empty": lambda: {}}


def host_method(method: str, params: dict[str, Any]) -> dict[str, Any]:
    """The host's own JSON-RPC methods the pane calls: recorded, answered with their documented shape."""
    HOST_CALLS.append({"method": method, "params": params})
    if method == "session.list":
        return {"sessions": []}
    if method == "session.active_list":
        return {"sessions": []}
    if method == "session.create":
        return {"session_id": f"harness-session-{len(HOST_CALLS)}", "stored_session_id": "harness"}
    if method == "prompt.submit":
        return {"admission_id": "harness", "submission_id": params.get("submission_id")}
    return {"ok": False, "error": f"harness host has no method {method!r}"}


RPC_BY_NAME = {f"plugin.{PLUGIN_ID}.{name}": handler for name, handler, _doc in rpc.RPC_METHODS}


class Handler(BaseHTTPRequestHandler):
    static: Path = REPO / "desktop" / "harness" / "dist"
    seeded: dict[str, Any] = {}

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002 (http.server's name); quiet
        return

    def _send(self, status: int, body: Any, content_type: str = "application/json") -> None:
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(status)
        self.send_header("content-type", content_type)
        self.send_header("content-length", str(len(data)))
        self.send_header("cache-control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:  # noqa: N802 (http.server's name)
        parts = urlsplit(self.path)
        if parts.path.startswith(API_PREFIX):
            # The same resolver the `read` verb uses (api.resolve_get), so REST and RPC reads cannot drift.
            resolved = api.resolve_get((parts.path[len(API_PREFIX):] or "/") + (f"?{parts.query}" if parts.query else ""))
            if resolved is None:
                return self._send(404, {"detail": "Not Found"})
            route, path_params, query = resolved
            status, body = route["handler"](query, path_params)
            return self._send(status, body)
        if parts.path == "/__state":
            return self._send(200, {"seeded": self.seeded, "board": BOARD.tasks, "board_calls": BOARD.calls,
                                    "host_calls": HOST_CALLS})
        name = "index.html" if parts.path in ("", "/") else parts.path.lstrip("/")
        target = (self.static / name).resolve()
        if self.static.resolve() not in target.parents and target != self.static.resolve() or not target.is_file():
            return self._send(404, b"not found", "text/plain")
        kind = mimetypes.guess_type(str(target))[0] or "application/octet-stream"
        if target.suffix in (".js", ".mjs"):
            kind = "text/javascript"
        return self._send(200, target.read_bytes(), kind)

    def do_POST(self) -> None:  # noqa: N802
        length = int(self.headers.get("content-length") or 0)
        payload = json.loads(self.rfile.read(length) or b"{}")
        if self.path == "/rpc":
            method, params = str(payload.get("method") or ""), payload.get("params") or {}
            # A read the harness asked to slow down (`POST /__delay`): with the threaded server, an older read can
            # then answer after a newer one — the reordering the pane must survive.
            target = str(params.get("path") or "") if isinstance(params, dict) else ""
            for needle, seconds in list(DELAYS.items()):
                if needle and needle in target:
                    time.sleep(seconds)
            handler = RPC_BY_NAME.get(method)
            if handler is not None:
                return self._send(200, {"result": handler(params, session_id=None)})
            return self._send(200, {"result": host_method(method, params)})
        if self.path == "/__attention":
            # A real Needs Attention item, raised the way a detector raises it (actions.open_attention), so the
            # pane's notification watcher sees exactly what it would see on a real orchestrator.
            def raise_item(conn):
                return actions.open_attention(
                    conn, workflow_id=str(payload.get("workflow_id") or self.seeded["workflow_id"]),
                    node_id=payload.get("node_id"), kanban_task_id=payload.get("kanban_task_id"),
                    cause_class=str(payload.get("cause_class") or "needs_input"),
                    problem=str(payload.get("problem") or "A worker asks which file format to use"),
                    observed_cause="harness")
            # open_attention answers (id, created): an open item for the same step and cause is returned, not repeated.
            item_id, created = db.with_write(raise_item)
            return self._send(200, {"ok": True, "id": item_id, "existed": not created})
        if self.path == "/__delay":
            needle = str(payload.get("match") or "")
            if payload.get("ms"):
                DELAYS[needle] = float(payload["ms"]) / 1000.0
            else:
                DELAYS.pop(needle, None)
            return self._send(200, {"ok": True, "delays": DELAYS})
        if self.path == "/__board":
            moved = BOARD.move(str(payload.get("task_id")), str(payload.get("status")),
                               block_kind=(str(payload["block_kind"]) if payload.get("block_kind") else None))
            if moved and payload.get("status") == "blocked" and payload.get("reason"):
                # What the worker's process does when it blocks: Hermes fires kanban_task_blocked with the reason.
                from orchestrator import hooks as hooks_mod
                hooks_mod.make_handler("kanban_task_blocked")(task_id=str(payload.get("task_id")), board="default",
                                                              run_id=1, reason=str(payload["reason"]))
            return self._send(200 if moved else 404, {"ok": moved})
        return self._send(404, {"detail": "Not Found"})


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--static", default=str(REPO / "desktop" / "harness" / "dist"))
    parser.add_argument("--seed", choices=sorted(SEEDS), default="studio")
    args = parser.parse_args()
    db.connect(create=True).close()
    install_fakes()
    Handler.static = Path(args.static)
    Handler.seeded = SEEDS[args.seed]()
    # Every card's first attempts get a worker session store under their assignee (session ids as `move` names them).
    for task in BOARD.tasks:
        if task.get("assignee"):
            seed_worker_sessions(str(task["assignee"]), [f"local-harness-{task['id']}-{n}" for n in (1, 2, 3)])
    # Threaded, so a slowed read does not hold the others up: answers can arrive out of order, as over a real socket.
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(json.dumps({"ready": True, "port": args.port, "data": os.environ["HERMES_ORCHESTRATOR_DATA"],
                      "seeded": Handler.seeded}), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
