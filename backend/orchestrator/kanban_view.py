"""Read-only window onto Kanban. We observe the board; we never write it.

Invariant I2 in ``ARCHITECTURE.md`` § 2: ``tasks.status``, ``claim_lock``, ``claim_expires`` and
``worker_pid`` are never written by us, and ``claim_task`` / ``_default_spawn`` are never called. This
module is where that invariant is enforced structurally: the connection is opened
``mode=ro`` at the URI level, so a stray write raises instead of landing.

What we read is an explicit allow-list (schema verified at ``hermes_cli/kanban_db.py:779-809``). Two
kinds of column stay out on purpose:

* **content** — ``body``, ``result``: transcripts and task bodies are the worker's output, and the
  Advisor reads projections and event deltas, not whole transcripts (§ 10, token efficiency).
* **privacy** — ``workspace_path``, ``tenant``: project layout and usernames. The host flags the same
  fields as privacy-bearing on the worker hooks (``hermes_cli/plugins.py:180-190``), so we do not
  launder them through our own reader.

The lease is described, not held: ``lease_state`` is derived from ``claim_expires``/``worker_pid`` and
only the derived label plus the expiry timestamp are kept. The lock token itself is never stored.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

# Verified to exist on the tasks table; anything else is not readable through this module.
# ``session_id`` is in the list because a Needs Attention reply has to be routed back to the session
# that asked (column declared at ``hermes_cli/kanban_db.py:866``); it is an id, not content, and the
# sessions pane already reads the same class of identifier through the host's own session API.
TASK_COLUMNS: tuple[str, ...] = (
    "id", "title", "assignee", "status", "priority", "created_by", "created_at", "started_at",
    "completed_at", "workspace_kind", "branch_name", "consecutive_failures", "claim_expires",
    "worker_pid", "session_id",
    # `block_kind` is the host's own word for *which kind* of stopped this is — one of
    # `dependency` / `needs_input` / `capability` / `transient`, or NULL when the failure breaker parked
    # the card (`hermes_cli/kanban_db.py:112`, `:3092-3121`). A label, not content, and the only place
    # the kind is recorded: the `kanban_task_blocked` hook carries `reason` but not `kind`
    # (`hermes_cli/plugins.py:171-175`). `block_recurrences` is the host's own count of block→unblock→
    # re-block cycles before it routes to `triage` (`kanban_db.py:114-116`).
    "block_kind", "block_recurrences",
)
EXCLUDED_COLUMNS: tuple[str, ...] = ("body", "result", "workspace_path", "tenant", "claim_lock")

# The LATEST run of a card (its highest ``task_runs.id``, hermes_cli/kanban_db.py:916-946): what its
# worker is doing, read from the board alone. ``summary``/``error``/``metadata`` are content and ``worker_pid`` a
# process — none of them is read. From the run's ``owner_admitted`` receipt (gateway/session_kanban.py:141-144;
# the host reads it the same way in kanban_owner_recovery.py:8-23) only ``session_id`` is kept: the receipt also
# names the owner's state.db path, pid and birth, which stay on the board.
RUN_COLUMNS: tuple[str, ...] = ("id", "task_id", "profile", "status", "started_at", "last_heartbeat_at",
                                "ended_at", "outcome")


class BoardUnavailable(Exception):
    """The board could not be located or opened read-only. Carries the reason for the UI."""


def _kanban_db():
    import hermes_cli.kanban_db as kanban_db  # allow-listed import

    return kanban_db


def board_path(board: str | None = None) -> Path:
    """Path via the host's own resolver (``kanban_db.kanban_db_path``, :564). No guessed layout."""
    try:
        path = _kanban_db().kanban_db_path(board)
    except Exception as exc:
        raise BoardUnavailable(
            f"hermes_cli.kanban_db.kanban_db_path() unavailable: {type(exc).__name__}: {exc}") from exc
    if not Path(path).exists():
        raise BoardUnavailable(f"board database not found at {path}")
    return Path(path)


def list_boards() -> tuple[list[str], list[str]]:
    """Known board slugs plus the gaps in that knowledge."""
    gaps: list[str] = []
    try:
        kanban_db = _kanban_db()
    except Exception as exc:
        return [], [f"board list unavailable: hermes_cli.kanban_db not importable "
                    f"({type(exc).__name__}); no filesystem fallback is attempted"]
    try:
        current = kanban_db.get_current_board()  # :424
    except Exception as exc:
        current = None
        gaps.append(f"current board unknown: get_current_board() raised {type(exc).__name__}")
    try:
        root = Path(kanban_db.boards_root())  # :413
        slugs = sorted(p.name for p in root.iterdir() if p.is_dir()) if root.exists() else []
    except Exception as exc:
        slugs = [current] if current else []
        gaps.append(f"board directory unreadable: {type(exc).__name__}: {exc}")
    if current and current not in slugs:
        slugs.append(current)
    return slugs, gaps


def current_board() -> tuple[str | None, list[str]]:
    """The board the host itself would open, via its own resolver — never a guessed default.

    A workflow that carries no board of its own still has to name one in every mutation, and
    ARCHITECTURE.md § 2 I7 says an action may not act on "whatever board is current" silently. This
    returns the slug *plus* the gaps in that knowledge, so the caller can pin it and say in the audit
    trail which board it resolved and how.
    """
    try:
        kanban_db = _kanban_db()
    except Exception as exc:
        return None, [f"current board unknown: hermes_cli.kanban_db not importable "
                      f"({type(exc).__name__})"]
    try:
        slug = kanban_db.get_current_board()  # :424
    except Exception as exc:
        return None, [f"current board unknown: get_current_board() raised {type(exc).__name__}"]
    if not slug:
        return None, ["the host reports no current board"]
    return str(slug), []


def open_board_ro(board: str | None = None) -> sqlite3.Connection:
    """A strictly read-only connection (``mode=ro``). Writes raise sqlite3.OperationalError."""
    path = board_path(board)
    uri = f"file:{path.as_posix()}?mode=ro"
    try:
        conn = sqlite3.connect(uri, uri=True, timeout=2.0)
    except sqlite3.Error as exc:
        raise BoardUnavailable(f"could not open {path} read-only: {exc}") from exc
    conn.row_factory = sqlite3.Row
    return conn


def _readable_columns(conn: sqlite3.Connection, table: str, wanted: Iterable[str]) -> list[str]:
    try:
        present = {row[1] for row in conn.execute(f"PRAGMA table_info({table})")}
    except sqlite3.Error:
        return []
    return [c for c in wanted if c in present]


def tasks_snapshot(task_ids: Iterable[str], *, board: str | None = None) -> dict[str, Any]:
    """Current state of the given tasks, read now, with the moment of the read attached."""
    ids = [t for t in task_ids if t]
    if not ids:
        return {"tasks": {}, "found": [], "missing": [], "read_at": _now(), "gaps": []}
    gaps: list[str] = []
    try:
        conn = open_board_ro(board)
    except BoardUnavailable as exc:
        return {"tasks": {}, "found": [], "missing": ids, "read_at": _now(), "gaps": [str(exc)]}
    try:
        columns = _readable_columns(conn, "tasks", TASK_COLUMNS)
        if not columns:
            return {"tasks": {}, "found": [], "missing": ids, "read_at": _now(),
                    "gaps": ["tasks table not present on this board"]}
        placeholders = ", ".join("?" * len(ids))
        sql = f"SELECT {', '.join(columns)} FROM tasks WHERE id IN ({placeholders})"
        rows = conn.execute(sql, ids).fetchall()
    except sqlite3.Error as exc:
        return {"tasks": {}, "found": [], "missing": ids, "read_at": _now(),
                "gaps": [f"read failed: {type(exc).__name__}: {exc}"]}
    finally:
        conn.close()
    found = {row["id"]: _shape(row) for row in rows}
    runs, run_gaps = _current_runs(board, list(found))
    for task_id, task in found.items():
        task["run"] = runs.get(task_id)
    gaps.append("state is a read, not a subscription; the next render reads again")
    # `run_gaps` stay apart from `gaps`: the cards WERE read, and callers (reconcile) treat a gap in `gaps` as a
    # board that could not be read. A board without run records is an older board, not an unreadable one.
    return {"tasks": found, "found": sorted(found), "missing": sorted(set(ids) - set(found)),
            "read_at": _now(), "gaps": gaps, "run_gaps": run_gaps}


def _current_runs(board: str | None, task_ids: list[str]) -> tuple[dict[str, dict[str, Any]], list[str]]:
    """``{task_id: run}`` for the cards' LATEST runs, and the gaps of that read. A card never claimed has no
    entry.

    Latest, not ``tasks.current_run_id``: Hermes points that column at a run only while it runs and clears it
    when the run ends (``_end_run``, hermes_cli/kanban_db.py:1846), so a finished card — or one back in ``ready``
    after a crashed attempt — would show no worker at all. The highest ``task_runs.id`` of a card is its latest
    attempt in every state. Kept apart from the card read: a board without these tables (an older Hermes) still
    shows its cards, and says why the worker line is missing."""
    if not task_ids:
        return {}, []
    try:
        conn = open_board_ro(board)
    except BoardUnavailable as exc:
        return {}, [f"runs not read: {exc}"]
    try:
        run_cols = _readable_columns(conn, "task_runs", RUN_COLUMNS)
        if not {"id", "task_id", "status"} <= set(run_cols):
            return {}, ["this board records no runs (task_runs missing): the worker line is not shown"]
        marks = ", ".join("?" * len(task_ids))
        picked = ", ".join(f"r.{c}" for c in run_cols)
        rows = conn.execute(
            f"SELECT {picked}, (SELECT COUNT(*) FROM task_runs n WHERE n.task_id = r.task_id AND n.id <= r.id)"
            f" AS attempt FROM task_runs r WHERE r.task_id IN ({marks})"
            f" AND r.id = (SELECT MAX(m.id) FROM task_runs m WHERE m.task_id = r.task_id)", task_ids).fetchall()
        latest = {row["task_id"]: row["id"] for row in rows}
        sessions: dict[str, str] = {}
        if latest and _readable_columns(conn, "task_events", ("task_id", "run_id", "kind", "payload")):
            for event in conn.execute(
                    f"SELECT task_id, run_id, payload FROM task_events WHERE task_id IN ({marks})"
                    f" AND kind = 'owner_admitted' ORDER BY id", task_ids):
                if latest.get(event["task_id"]) != event["run_id"]:
                    continue  # an earlier attempt's worker
                session = _receipt_session(event["payload"])
                if session:
                    sessions[event["task_id"]] = session
    except sqlite3.Error as exc:
        return {}, [f"runs not read: {type(exc).__name__}: {exc}"]
    finally:
        conn.close()
    runs: dict[str, dict[str, Any]] = {}
    for row in rows:
        keys = set(row.keys())
        runs[row["task_id"]] = {
            "run_id": row["id"], "attempt": row["attempt"], "status": row["status"],
            "profile": row["profile"] if "profile" in keys else None,
            "started_at": row["started_at"] if "started_at" in keys else None,
            "last_heartbeat_at": row["last_heartbeat_at"] if "last_heartbeat_at" in keys else None,
            "ended_at": row["ended_at"] if "ended_at" in keys else None,
            "outcome": row["outcome"] if "outcome" in keys else None,
            "session_id": sessions.get(row["task_id"]),
            "read_at_epoch": _epoch(),
        }
    return runs, []


#: The run columns the replay reads: when an attempt began and ended, and how. No pid, summary, error or metadata.
ATTEMPT_COLUMNS: tuple[str, ...] = ("id", "task_id", "profile", "status", "started_at", "ended_at", "outcome")
#: Attempts kept per card for the replay (the newest); a card that crashed a hundred times still reads quickly.
ATTEMPTS_PER_CARD = 20


def card_runs(board: str | None, task_ids: list[str]) -> tuple[dict[str, list[dict[str, Any]]], list[str]]:
    """``{task_id: [attempt, ...]}`` — every run the board recorded for these cards, oldest first, numbered as
    attempts (1, 2, …): when it began, when it ended, and how (``outcome``). This is what a replay needs, because
    our own hooks never see a card the dispatcher moves in another profile; the board records every attempt.
    Read-only, and only the columns in ``ATTEMPT_COLUMNS``. A card never claimed has no entry; a board without
    ``task_runs`` says so in the gaps."""
    if not task_ids:
        return {}, []
    try:
        conn = open_board_ro(board)
    except BoardUnavailable as exc:
        return {}, [f"attempts not read: {exc}"]
    try:
        cols = _readable_columns(conn, "task_runs", ATTEMPT_COLUMNS)
        if not {"id", "task_id", "status", "started_at"} <= set(cols):
            return {}, ["this board records no runs (task_runs missing): there is nothing to replay from the board"]
        marks = ", ".join("?" * len(task_ids))
        rows = conn.execute(f"SELECT {', '.join(cols)} FROM task_runs WHERE task_id IN ({marks}) ORDER BY id",
                            task_ids).fetchall()
    except sqlite3.Error as exc:
        return {}, [f"attempts not read: {type(exc).__name__}: {exc}"]
    finally:
        conn.close()
    out: dict[str, list[dict[str, Any]]] = {}
    for row in rows:
        keys = set(row.keys())
        attempts = out.setdefault(row["task_id"], [])
        attempts.append({
            "run_id": row["id"], "attempt": len(attempts) + 1, "status": row["status"],
            "profile": row["profile"] if "profile" in keys else None,
            "started_at": row["started_at"],
            "ended_at": row["ended_at"] if "ended_at" in keys else None,
            "outcome": row["outcome"] if "outcome" in keys else None,
        })
    return {task: attempts[-ATTEMPTS_PER_CARD:] for task, attempts in out.items()}, []


def _receipt_session(payload: Any) -> str | None:
    """The worker session id from an ``owner_admitted`` receipt, and nothing else from it."""
    try:
        receipt = json.loads(payload) if isinstance(payload, str) else None
    except ValueError:
        return None
    session = receipt.get("session_id") if isinstance(receipt, dict) else None
    return session if isinstance(session, str) and session else None


def task_list(*, board: str | None = None, status: str | None = None,
              assignee: str | None = None, limit: int = 200) -> dict[str, Any]:
    """A page of tasks for the read-only board view and the import picker (§ 14: Kanban is the source).

    Nothing here writes, and nothing here invents a column: only ``TASK_COLUMNS`` survives the
    allow-list, ``EXCLUDED_COLUMNS`` never does, and the lease is reported as the derived label
    ``_lease`` produces. Ordering is by ``created_at`` when that column exists, otherwise by id, so
    two reads of an unchanged board return the same order.
    """
    cap = max(1, min(int(limit or 1), 500))
    try:
        conn = open_board_ro(board)
    except BoardUnavailable as exc:
        return {"tasks": [], "total": 0, "board": board, "read_at": _now(), "gaps": [str(exc)]}
    try:
        columns = _readable_columns(conn, "tasks", TASK_COLUMNS)
        if "id" not in columns:
            return {"tasks": [], "total": 0, "board": board, "read_at": _now(),
                    "gaps": ["tasks table not present on this board"]}
        where, args = [], []
        if status and "status" in columns:
            where.append("status = ?"); args.append(status)
        if assignee and "assignee" in columns:
            where.append("assignee = ?"); args.append(assignee)
        clause = (" WHERE " + " AND ".join(where)) if where else ""
        order = "created_at DESC, id" if "created_at" in columns else "id"
        total = conn.execute(f"SELECT COUNT(*) FROM tasks{clause}", args).fetchone()[0]
        rows = conn.execute(
            f"SELECT {', '.join(columns)} FROM tasks{clause} ORDER BY {order} LIMIT ?",
            (*args, cap)).fetchall()
    except sqlite3.Error as exc:
        return {"tasks": [], "total": 0, "board": board, "read_at": _now(),
                "gaps": [f"read failed: {type(exc).__name__}: {exc}"]}
    finally:
        conn.close()
    return {"tasks": [_shape(r) for r in rows], "total": int(total), "board": board,
            "limit": cap, "returned": len(rows), "read_at": _now(),
            "gaps": ["state is a read, not a subscription; the next render reads again"]}


def parents_by_child(task_ids: Iterable[str], *, board: str | None = None) -> dict[str, Any]:
    """Parent links for the given tasks, read from ``task_links``.

    The dependency graph is Kanban's, not ours (ARCHITECTURE.md § 4), so an imported workflow gets
    its edges by reading the host's own link table — ``task_links(parent_id, child_id)``, declared at
    ``hermes_cli/kanban_db.py:886-890`` and written only by ``link_tasks`` (:1312). Read-only, same
    ``mode=ro`` connection as every other read here; a board without the table yields a gap, not an
    invented edge list.
    """
    ids = sorted({t for t in task_ids if t})
    if not ids:
        return {"parents": {}, "gaps": []}
    try:
        conn = open_board_ro(board)
    except BoardUnavailable as exc:
        return {"parents": {}, "gaps": [str(exc)]}
    try:
        cols = {row[1] for row in conn.execute("PRAGMA table_info(task_links)")}
        if not {"parent_id", "child_id"} <= cols:
            return {"parents": {}, "gaps": ["task_links table not present on this board"]}
        placeholders = ", ".join("?" * len(ids))
        rows = conn.execute(
            f"SELECT parent_id, child_id FROM task_links WHERE child_id IN ({placeholders})",
            ids).fetchall()
    except sqlite3.Error as exc:
        return {"parents": {}, "gaps": [f"link read failed: {type(exc).__name__}: {exc}"]}
    finally:
        conn.close()
    parents: dict[str, list[str]] = {}
    for row in rows:
        parents.setdefault(str(row["child_id"]), [])
        if str(row["parent_id"]) not in parents[str(row["child_id"])]:
            parents[str(row["child_id"])].append(str(row["parent_id"]))
    return {"parents": {k: sorted(v) for k, v in sorted(parents.items())}, "gaps": []}


def _shape(row: sqlite3.Row) -> dict[str, Any]:
    data = {key: row[key] for key in row.keys()}
    data["lease"] = _lease(row)
    data.pop("worker_pid", None)  # kept only as the derived label below
    return data


def _lease(row: sqlite3.Row) -> dict[str, Any]:
    """Describe the lease without holding it. ``status``/``claim_expires``/``worker_pid`` are read and
    never written (I2)."""
    keys = set(row.keys())
    status = row["status"] if "status" in keys else None
    expires = row["claim_expires"] if "claim_expires" in keys else None
    pid = row["worker_pid"] if "worker_pid" in keys else None
    if status != "running":
        state = "none"
    elif expires is None:
        state = "unknown"
    elif int(expires) <= _epoch():
        state = "expired"
    elif pid:
        state = "held"
    else:
        state = "held_without_pid"
    return {"state": state, "claim_expires": expires, "observed_at": _now(),
            "basis": "read of tasks.claim_expires/worker_pid (never written)"}


def assignee_probe(*, board: str | None = None) -> dict[str, Any]:
    """Who has appeared on this board, derived from task rows.

    This is deliberately labelled. There is no verified read API for the authoritative agent/profile
    registry, so a profile that has never touched a task is **not** visible here. Validation rule V6
    says the assignee must exist in the *current* probe; with this source the probe is the board, and
    the gap is reported instead of being quietly widened.
    """
    try:
        conn = open_board_ro(board)
    except BoardUnavailable as exc:
        return {"assignees": [], "capabilities": {}, "source": "unavailable", "gaps": [str(exc)]}
    try:
        rows = conn.execute(
            "SELECT assignee, COUNT(*) AS n FROM tasks WHERE assignee IS NOT NULL AND assignee <> ''"
            " GROUP BY assignee ORDER BY n DESC").fetchall()
    except sqlite3.Error as exc:
        conn.close()
        return {"assignees": [], "capabilities": {}, "source": "unavailable",
                "gaps": [f"assignee query failed: {type(exc).__name__}: {exc}"]}
    conn.close()
    assignees = [row["assignee"] for row in rows]
    return {
        "assignees": assignees,
        "capabilities": {},
        "source": "distinct tasks.assignee on this board",
        "observed_at": _now(),
        "gaps": [
            "capabilities per assignee are not readable through this module: required-tool checks "
            "(V6) fall back to the agent tool registry",
            "a profile that has never touched a task is invisible here",
        ],
    }


def comment_present(task_id: str, body: str, *, since_epoch: int, board: str | None = None
                    ) -> tuple[bool | None, list[str]]:
    """Whether a comment with exactly this text exists on the task since a moment — yes or no only.

    Asked for one reason: a comment of ours whose attempt crashed between the host call and our record
    may already be on the card, and the host's ``kanban_comment`` has no idempotency key of its own, so
    posting again would hand the worker the same instruction twice. Comment *content* still stays out of
    this module (``EXCLUDED_COLUMNS``): the comparison runs inside SQLite against the text we wrote
    ourselves, and only the boolean leaves it. ``None`` means the board could not answer.
    """
    try:
        conn = open_board_ro(board)
    except BoardUnavailable as exc:
        return None, [str(exc)]
    try:
        row = conn.execute(
            "SELECT 1 FROM task_comments WHERE task_id = ? AND body = ? AND created_at >= ? LIMIT 1",
            (str(task_id), str(body).strip(), int(since_epoch))).fetchone()
    except sqlite3.Error as exc:
        return None, [f"comment check failed: {type(exc).__name__}: {exc}"]
    finally:
        conn.close()
    return row is not None, []


def status_counts(*, board: str | None = None) -> dict[str, Any]:
    try:
        conn = open_board_ro(board)
    except BoardUnavailable as exc:
        return {"counts": {}, "board": board, "gaps": [str(exc)]}
    try:
        rows = conn.execute("SELECT status, COUNT(*) AS n FROM tasks GROUP BY status").fetchall()
    except sqlite3.Error as exc:
        conn.close()
        return {"counts": {}, "board": board, "gaps": [f"count query failed: {exc}"]}
    conn.close()
    return {"counts": {row["status"]: int(row["n"]) for row in rows}, "board": board,
            "observed_at": _now(), "gaps": []}


def availability() -> tuple[bool, str]:
    """Preflight probe: can we observe the board at all, and if not, why."""
    try:
        path = board_path(None)
    except BoardUnavailable as exc:
        return False, str(exc)
    return True, f"opened read-only at {path} (sqlite uri mode=ro)"


def _epoch() -> int:
    return int(datetime.now(timezone.utc).timestamp())


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")
