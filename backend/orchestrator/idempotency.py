"""Idempotency keys: the guard against a duplicate mutation on a retry.

Why this exists rather than "the UI disables the button": an apply that creates Kanban tasks can be
retried by a impatient user, a re-delivered RPC, or a hook that fires twice. The log of the attempt is
therefore written **before** the effect, keyed by an ``op_id`` the caller supplies:

* same ``op_id`` + same request hash  → the stored result is replayed, no second effect
* same ``op_id`` + different hash     → :class:`ConflictError`; the caller is confused, we do not guess
* same ``op_id`` still ``started``    → :class:`InFlightError`; a previous attempt owns the effect

Two layers cooperate and neither is trusted alone. Our ledger decides whether to act at all; Kanban's
own ``create_task(..., idempotency_key=...)`` parameter (``hermes_cli/kanban_db.py:1121-1133``) makes
the create itself re-entrant, and the crash window between "created" and "bound" is handled by the
intent row plus the marker comment described in ``ARCHITECTURE.md`` § 7.
"""

from __future__ import annotations

import sqlite3
from typing import Any, Mapping

from .events import scrub, scrub_text
from .model import canonical_json, sha256, utc_now


class ConflictError(Exception):
    """The same op_id arrived with a different request. Never replayed, never re-applied."""


class InFlightError(Exception):
    """An earlier attempt with this op_id has not finished."""


class UnknownOperation(Exception):
    """complete()/fail() called for an op_id we never began."""


def request_hash(payload: Mapping[str, Any]) -> str:
    return sha256(canonical_json(dict(payload)))


def derive_op_id(*parts: str) -> str:
    """A deterministic op_id from stable parts (workflow, revision, actor, action).

    Callers may of course send their own uuid; this exists so a caller that has no natural key can
    still be idempotent across a retry of the *same* intent.
    """
    return sha256(canonical_json(list(parts)))[:32]


def peek(conn: sqlite3.Connection, op_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM idempotency_key WHERE op_id = ?", (op_id,)).fetchone()
    if row is None:
        return None
    return {
        "op_id": row["op_id"], "caller": row["caller"], "request_hash": row["request_hash"],
        "state": row["state"], "result": _load(row["result"]), "error": row["error"],
        "created_at": row["created_at"], "completed_at": row["completed_at"],
    }


def begin(conn: sqlite3.Connection, *, op_id: str, caller: str, request: Mapping[str, Any]) -> dict[str, Any]:
    """Claim the key. Returns ``{"replay": <stored result>}`` or ``{"replay": None}`` when it is ours.

    Must run inside the caller's write transaction, so the claim and the effect commit together.
    """
    if not op_id or len(op_id) > 128:
        raise ValueError("op_id must be a non-empty string of at most 128 characters")
    digest = request_hash(request)
    existing = peek(conn, op_id)
    if existing is None:
        conn.execute(
            "INSERT INTO idempotency_key (op_id, caller, request_hash, state, created_at)"
            " VALUES (?, ?, ?, 'started', ?)",
            (op_id, caller, digest, utc_now()),
        )
        return {"replay": None, "op_id": op_id, "request_hash": digest}
    if existing["request_hash"] != digest:
        raise ConflictError(
            f"op_id {op_id} was already used with a different request "
            f"(stored {existing['request_hash'][:12]}…, this one {digest[:12]}…)"
        )
    if existing["state"] == "started":
        raise InFlightError(f"op_id {op_id} is still in flight, started {existing['created_at']}")
    if existing["state"] == "failed":
        # A failed attempt is replayable: the effect did not land, and the caller is the same. The new
        # attempt starts now — keeping the old created_at would make it look stale from its first moment,
        # and a stale claim is one another caller may reclaim while this one is still running.
        conn.execute(
            "UPDATE idempotency_key SET state='started', error=NULL, completed_at=NULL, created_at=?"
            " WHERE op_id=?",
            (utc_now(), op_id),
        )
        return {"replay": None, "op_id": op_id, "request_hash": digest}
    return {"replay": existing["result"], "op_id": op_id, "request_hash": digest}


def complete(conn: sqlite3.Connection, op_id: str, result: Mapping[str, Any]) -> None:
    cur = conn.execute(
        "UPDATE idempotency_key SET state='done', result=?, completed_at=? WHERE op_id=? AND state='started'",
        (_dump(scrub(result)), utc_now(), op_id),
    )
    if cur.rowcount == 0:
        raise UnknownOperation(f"no in-flight op_id {op_id} to complete")


def fail(conn: sqlite3.Connection, op_id: str, error: str) -> None:
    cur = conn.execute(
        "UPDATE idempotency_key SET state='failed', error=?, completed_at=? WHERE op_id=? AND state='started'",
        (scrub_text(str(error))[:600], utc_now(), op_id),
    )
    if cur.rowcount == 0:
        raise UnknownOperation(f"no in-flight op_id {op_id} to fail")


def _dump(value: Any) -> str:
    return canonical_json(value if value is not None else {})


def _load(raw: Any) -> Any:
    import json

    if not raw:
        return None
    try:
        return json.loads(raw)
    except (TypeError, ValueError):
        return {"unparseable_stored_result": True}
