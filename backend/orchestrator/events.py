"""Append-only event log: the write path, and cursor paging for the read path.

Shape and rules are ``ARCHITECTURE.md`` § 6. Three properties this module is responsible for:

* **Cursor, not clock.** Clients page with the row id (``after=<id>``). Two events written in the same
  second keep their order; a wall-clock page boundary would drop or repeat one.
* **Transition, not state.** A handler appends what happened; nothing here writes a "current state"
  row that later reads would trust over a fresh Kanban read.
* **Redaction before insert.** The Kanban observer kwargs carry privacy-sensitive fields —
  ``workspace_path`` on ``on_kanban_worker_spawned`` and the ``DispatchResult`` on
  ``on_kanban_dispatch_tick`` carry task ids, assignees and workspace paths
  (hermes_cli/plugins.py:177-197). Field names are never persisted verbatim into an export we ship.

Retention compaction is deliberately **not** implemented here, and neither is the feature that
reason defers it: replay (ARCHITECTURE.md § 6, component C15) is designed but **not built** — there
is no ``GET /replay``, no replay RPC and no replay mode. It stays unbuilt in the log's contract
because this table is the only substrate a replay will ever have, so trimming it before a snapshot
format exists would make the future replay silently lossy rather than loudly unavailable. The table
is append-only until both land together.
"""

from __future__ import annotations

import re
import sqlite3
from typing import Any, Iterable, Mapping, Sequence

from .model import Event, event_from_row

MAX_PAGE = 200
DEFAULT_PAGE = 50

# Dropped from any payload before it reaches the database. Matched case-insensitively as a substring
# so a nested key such as ``worker_workspace_path`` cannot slip through.
_REDACT_MARKERS = (
    "workspace_path", "workspace", "token", "secret", "api_key", "password", "cookie",
    "authorization", "prompt", "transcript", "body",
)
_MAX_REASON_CHARS = 400

# Credential shapes, for when Hermes' own redactor cannot be imported (CI, a standalone run). With Hermes present its
# redactor runs first and this only catches what it left.
_FALLBACK_SECRETS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}"), "«redacted»"),
    (re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{20,}"), "«redacted»"),
    (re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}"), "«redacted»"),
    (re.compile(r"\bAKIA[0-9A-Z]{16}\b"), "«redacted»"),
    (re.compile(r"\bAIza[0-9A-Za-z_-]{30,}"), "«redacted»"),
    (re.compile(r"(?i)\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{12,}"), r"\1 «redacted»"),
    (re.compile(r"(?i)\b([A-Z0-9_]*(?:API_?KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL)[A-Z0-9_]*)\s*([=:])\s*['\"]?"
                r"[^\s'\"&,;]{6,}['\"]?"), r"\1\2«redacted»"),
)


def scrub_text(text: str) -> str:
    """The text with every credential in it replaced; the words around it stay readable.

    Hermes' own redactor first (``agent.redact:redact_sensitive_text``, public plugin API): ``force`` because a
    stored record is a boundary secrets must not cross even when a person switched redaction off for chats, and
    ``file_read``/``secret_file`` for a sentinel nobody can mistake for a usable key instead of a head/tail mask.
    """
    if not text:
        return text
    out = str(text)
    try:
        from agent.redact import redact_sensitive_text  # allow-listed host import (plugin_api.json)
        try:
            out = redact_sensitive_text(out, force=True, file_read=True, secret_file=True)
        except TypeError:  # an older Hermes without the sentinel flags
            out = redact_sensitive_text(out, force=True)
    except Exception:
        pass
    for pattern, replacement in _FALLBACK_SECRETS:
        out = pattern.sub(replacement, out)
    return out


def scrub(value: Any) -> Any:
    """:func:`scrub_text` over every string in a JSON-like value; other leaves stay as they are."""
    if isinstance(value, str):
        return scrub_text(value)
    if isinstance(value, Mapping):
        return {k: scrub(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [scrub(v) for v in value]
    return value


def _scalar(value: Any) -> Any:
    """Keep a nested leaf honest: numbers and bools stay numbers and bools, text is bounded."""
    if isinstance(value, (int, float, bool)) or value is None:
        return value
    return scrub_text(str(value))[:120]


def redact(payload: Mapping[str, Any] | None) -> dict[str, Any]:
    """Drop privacy-bearing keys and bound the size of what stays."""
    if not payload:
        return {}
    out: dict[str, Any] = {}
    for key, value in payload.items():
        name = str(key).lower()
        if any(marker in name for marker in _REDACT_MARKERS):
            out[f"{key}_redacted"] = True
            continue
        if isinstance(value, (int, float, bool)) or value is None:
            out[key] = value
        elif isinstance(value, str):
            out[key] = scrub_text(value)[:_MAX_REASON_CHARS]
        elif isinstance(value, (list, tuple)):
            out[key] = [scrub_text(str(v))[:120] for v in list(value)[:20]]
        elif isinstance(value, Mapping):
            # Our own sweep records carry numbers inside sub-objects (cost, summary). Privacy
            # filtering must not turn those into nothing at all, so recurse one level.
            out[key] = {str(k)[:64]: _scalar(v) for k, v in list(value.items())[:20]}
        else:
            # DispatchResult and friends: keep the field names, which are the contract, not the values.
            keys = list(getattr(value, "__dict__", {}) or {})
            out[key] = {"fields": sorted(str(k) for k in keys)[:40]}
    return out


def append(conn: sqlite3.Connection, event: Event) -> int:
    """Append one event inside the caller's transaction. Returns the row id (the cursor)."""
    if isinstance(getattr(event, "reason", None), str) and event.reason:
        object.__setattr__(event, "reason", scrub_text(event.reason))
    columns = Event.columns()
    sql = f"INSERT INTO event ({', '.join(columns)}) VALUES ({', '.join('?' * len(columns))})"
    cur = conn.execute(sql, event.to_row())
    return int(cur.lastrowid or 0)


def append_event(conn: sqlite3.Connection, *, source: str, type: str, source_ref: str | None = None,
                 payload: Mapping[str, Any] | None = None, **fields: Any) -> int:
    """Convenience wrapper that redacts and fills the honesty envelope."""
    from .model import Honesty

    known = {k: fields.pop(k) for k in list(fields) if k in Event.__dataclass_fields__}
    if isinstance(known.get("reason"), str):
        known["reason"] = scrub_text(known["reason"])
    event = Event(
        ts=known.pop("ts", None) or _now(),
        source=source,
        type=type,
        source_ref=source_ref,
        payload=redact(payload),
        honesty=known.pop("honesty", None) or Honesty.build(evidence=(source_ref or source,)),
        **known,
    )
    return append(conn, event)


def read_after(conn: sqlite3.Connection, *, after: int = 0, limit: int = DEFAULT_PAGE,
               workflow_id: str | None = None, types: Sequence[str] | None = None) -> dict[str, Any]:
    """One page of events with the cursor to continue from. Never a full-table read."""
    page = max(1, min(int(limit or DEFAULT_PAGE), MAX_PAGE))
    sql = ["SELECT * FROM event WHERE id > ?"]
    params: list[Any] = [int(after)]
    if workflow_id:
        sql.append("AND workflow_id = ?")
        params.append(workflow_id)
    if types:
        sql.append(f"AND type IN ({', '.join('?' * len(types))})")
        params.extend(types)
    sql.append("ORDER BY id ASC LIMIT ?")
    params.append(page + 1)
    rows = conn.execute(" ".join(sql), params).fetchall()
    has_more = len(rows) > page
    page_rows = rows[:page]
    return {
        "events": [_to_jsonable(event_from_row(row), int(row["id"])) for row in page_rows],
        "next_cursor": int(page_rows[-1]["id"]) if page_rows else int(after),
        "has_more": has_more,
        "page_size": page,
    }


def _to_jsonable(event: Event, row_id: int) -> dict[str, Any]:
    data: dict[str, Any] = {"id": row_id}
    for key in Event.__dataclass_fields__:
        if key == "honesty":
            data["honesty"] = event.honesty.to_dict()
        else:
            data[key] = getattr(event, key)
    return data


def counts(conn: sqlite3.Connection, *, workflow_id: str | None = None) -> dict[str, Any]:
    """Cheap aggregate for the status pane: latest cursor plus per-type totals."""
    where, params = ("WHERE workflow_id = ?", [workflow_id]) if workflow_id else ("", [])
    total = conn.execute(f"SELECT COUNT(*) AS n, MAX(id) AS top FROM event {where}", params).fetchone()
    by_type = conn.execute(
        f"SELECT type, COUNT(*) AS n FROM event {where} GROUP BY type ORDER BY n DESC", params
    ).fetchall()
    return {"total": int(total["n"] or 0), "latest_cursor": int(total["top"] or 0),
            "by_type": {row["type"]: int(row["n"]) for row in by_type}}


def latest(conn: sqlite3.Connection) -> int:
    row = conn.execute("SELECT MAX(id) FROM event").fetchone()
    return int(row[0] or 0)


def _now() -> str:
    from .model import utc_now

    return utc_now()
