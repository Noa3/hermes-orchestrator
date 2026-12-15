"""What a running worker is doing, as tool NAMES, read without touching the worker.

A Kanban worker runs as an ordinary session in its profile's gateway (gateway/session_kanban.py: "Trusted
dispatcher claims enter the ordinary owner's durable admission queue"), and Hermes writes each tool call and
its result to that profile's ``state.db`` before any UI sees it (agent/tool_executor.py
``_flush_session_db_after_tool_progress``). So the trail is a strictly read-only (``mode=ro``) query of that file:
no gateway call, no session attach, nothing the host counts as a reconnect.

What is read is deliberately narrow: ``messages.tool_name`` for finished calls, and the call ids and function
NAMES out of the latest assistant ``tool_calls`` for the one still running. Arguments, results, message text
and reasoning are never selected or returned. Which session, and which profile, come from the board's own run
record for the card (``kanban_view._current_runs``), never from the caller: the pane can ask about a card,
not about an arbitrary session.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
import sqlite3
from pathlib import Path
from typing import Any

from . import kanban_view

KEEP = 5


def _profile_home(profile: str) -> Path:
    """The profile's HERMES_HOME, by Hermes' own resolver (validates the name; refuses path tricks)."""
    from hermes_cli.profiles import get_profile_dir  # allow-listed import

    return Path(get_profile_dir(profile))


def _open_ro(path: Path) -> sqlite3.Connection:
    conn = sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True, timeout=2.0)
    conn.row_factory = sqlite3.Row
    return conn


def _iso(value: Any) -> str | None:
    """The store's epoch seconds as ISO time (UTC); anything unreadable is ``None``, never a guess."""
    try:
        return datetime.fromtimestamp(float(value), tz=timezone.utc).replace(microsecond=0).isoformat()
    except (TypeError, ValueError, OverflowError, OSError):
        return None


def _call_names(raw: Any) -> list[tuple[str, str]]:
    """``[(call_id, function name)]`` from an assistant ``tool_calls`` column; everything else is dropped here."""
    try:
        calls = json.loads(raw) if isinstance(raw, str) else None
    except ValueError:
        return []
    out: list[tuple[str, str]] = []
    for call in calls if isinstance(calls, list) else []:
        if not isinstance(call, dict):
            continue
        fn = call.get("function")
        name = fn.get("name") if isinstance(fn, dict) else call.get("name")
        call_id = call.get("id")
        if isinstance(name, str) and name and isinstance(call_id, str) and call_id:
            out.append((call_id, name))
    return out


def session_trail(state_db: Path, session_id: str, *, keep: int = KEEP) -> dict[str, Any]:
    """The last ``keep`` tool calls of one session, oldest first: ``{"name", "running", "at"}`` each — ``at`` is when
    a finished call answered, or when a running one was asked (ISO, from the store's own epoch seconds)."""
    if not state_db.is_file():
        return {"steps": [], "gaps": [f"the worker profile has no session store at {state_db.name}"]}
    try:
        conn = _open_ro(state_db)
    except sqlite3.Error as exc:
        return {"steps": [], "gaps": [f"session store not readable: {type(exc).__name__}"]}
    try:
        finished = conn.execute(
            "SELECT id, tool_call_id, tool_name, timestamp FROM messages WHERE session_id = ? AND role = 'tool'"
            " ORDER BY id DESC LIMIT ?", (session_id, keep)).fetchall()
        asked = conn.execute(
            "SELECT id, tool_calls, timestamp FROM messages WHERE session_id = ? AND role = 'assistant'"
            " AND tool_calls IS NOT NULL AND tool_calls != '' ORDER BY id DESC LIMIT 1", (session_id,)).fetchone()
    except sqlite3.Error as exc:
        return {"steps": [], "gaps": [f"session store not readable: {type(exc).__name__}: {exc}"]}
    finally:
        conn.close()
    done_ids = {row["tool_call_id"] for row in finished if row["tool_call_id"]}
    steps = [{"name": str(row["tool_name"] or "tool"), "running": False, "at": _iso(row["timestamp"])}
             for row in reversed(finished)]
    if asked is not None:
        steps += [{"name": name, "running": True, "at": _iso(asked["timestamp"])}
                  for call_id, name in _call_names(asked["tool_calls"]) if call_id not in done_ids]
    return {"steps": steps[-keep:], "gaps": []}


BASIS = ("tool names from the worker profile's own session store, read-only; never arguments, results or text")
MAX_BATCH = 20


def _trail_for(run: dict[str, Any] | None) -> dict[str, Any]:
    """One card's trail from its latest run: read only while that attempt runs."""
    if run is None:
        return {"steps": [], "running": False, "gaps": ["this card has no attempt yet"]}
    if run.get("status") != "running":
        return {"steps": [], "running": False, "gaps": []}
    profile, session_id = run.get("profile"), run.get("session_id")
    if not profile or not session_id:
        return {"steps": [], "running": True, "gaps": ["the board does not name this attempt's worker session yet"]}
    try:
        home = _profile_home(str(profile))
    except Exception as exc:  # an invalid or unknown profile name: say so, never guess a path
        return {"steps": [], "running": True, "gaps": [f"worker profile {profile!r} not resolvable: {exc}"]}
    trail = session_trail(home / "state.db", str(session_id))
    return {"steps": trail["steps"], "running": True, "profile": profile, "gaps": trail["gaps"]}


def worker_trails(task_ids: list[str], *, board: str | None = None) -> dict[str, Any]:
    """The trails of several cards with one board read — the studio asks for every running card at once."""
    wanted = [t for t in dict.fromkeys(str(t).strip() for t in task_ids) if t]
    gaps: list[str] = []
    if len(wanted) > MAX_BATCH:
        gaps.append(f"only the first {MAX_BATCH} of {len(wanted)} cards were read")
        wanted = wanted[:MAX_BATCH]
    runs, run_gaps = kanban_view._current_runs(board, wanted) if wanted else ({}, [])
    return {"ok": True, "board": board, "basis": BASIS, "gaps": gaps + list(run_gaps),
            "trails": {t: _trail_for(runs.get(t)) for t in wanted}}


def worker_trail(task_id: str, *, board: str | None = None) -> dict[str, Any]:
    """The trail of one card's latest attempt while it runs; an empty trail, with the reason, otherwise."""
    batch = worker_trails([task_id], board=board)
    one = batch["trails"].get(task_id) or {"steps": [], "running": False, "gaps": []}
    return {"ok": True, "task_id": task_id, "board": board, "basis": BASIS, **one,
            "gaps": batch["gaps"] + one["gaps"]}
