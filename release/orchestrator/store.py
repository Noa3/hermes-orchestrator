"""Writes and reads for our own rows: workflows, revisions, policy, decisions.

Ownership stays where ``ARCHITECTURE.md`` § 4 put it. This module writes the definition and the audit
trail; it never writes a Kanban column, never claims a task and never dispatches. The only path that
turns a revision into Kanban tasks is the gateway adapter in a later step, and it goes through the
same idempotency key recorded here.
"""

from __future__ import annotations

import json
import sqlite3
import uuid
from typing import Any, Mapping

from . import policy as policy_mod
from .model import Graph, canonical_json, utc_now
from .validate import ValidationReport, validate_graph

GLOBAL_POLICY = "global"


class StaleRevisionError(Exception):
    """``base_revision`` did not match the current head: a conflict, not a warning."""


class InvalidGraphError(Exception):
    """The Validator refused this revision, so it was not stored."""


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


def ensure_workflow(conn: sqlite3.Connection, *, key: str, title: str, board: str | None = None,
                    actor: str = "user") -> dict[str, Any]:
    """Idempotent by ``key``: calling it twice returns the same workflow."""
    now = utc_now()
    existing = conn.execute("SELECT * FROM workflow WHERE key = ?", (key,)).fetchone()
    if existing:
        return dict(existing)
    workflow_id = new_id("wf")
    conn.execute(
        "INSERT INTO workflow (id, key, title, board, status, created_at, updated_at)"
        " VALUES (?, ?, ?, ?, 'draft', ?, ?)",
        (workflow_id, key, title, board, now, now),
    )
    return {"id": workflow_id, "key": key, "title": title, "board": board, "status": "draft",
            "created_at": now, "updated_at": now}


def head_revision(conn: sqlite3.Connection, workflow_id: str) -> int:
    row = conn.execute(
        "SELECT MAX(revision) AS r FROM workflow_revision WHERE workflow_id = ?", (workflow_id,)
    ).fetchone()
    return int(row["r"]) if row and row["r"] is not None else 0


def put_revision(conn: sqlite3.Connection, workflow_id: str, graph: Graph, *, base_revision: int,
                 actor: str, validation: ValidationReport | None = None,
                 **validate_kwargs: Any) -> dict[str, Any]:
    """Store a validated revision as an immutable row.

    The gate is not decorative:

    * ``base_revision`` must equal the current head, or :class:`StaleRevisionError` — two editors who
      both started from revision 3 must not both "win" (I1, one writer per entity).
    * the Validator must approve **this content hash**. A report passed in for a different graph is
      refused (``ARCHITECTURE.md`` § 7: "an apply takes the plan's content hash").
    """
    head = head_revision(conn, workflow_id)
    if base_revision != head:
        raise StaleRevisionError(
            f"workflow {workflow_id} is at revision {head}, this change was based on {base_revision}")
    report = validation or validate_graph(graph, **validate_kwargs)
    if report.content_hash != graph.content_hash():
        raise InvalidGraphError(
            f"validation report is for {report.content_hash[:12]}…, not for this graph "
            f"({graph.content_hash()[:12]}…)")
    if not report.ok:
        raise InvalidGraphError(
            "validator refused this revision: "
            + "; ".join(f"{f.rule}: {f.message}" for f in report.errors[:6]))
    now = utc_now()
    revision = head + 1
    revision_id = new_id("rev")
    conn.execute(
        "INSERT INTO workflow_revision (id, workflow_id, revision, base_revision, content_hash,"
        " graph, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (revision_id, workflow_id, revision, base_revision, graph.content_hash(),
         canonical_json(graph.to_dict()), now, actor),
    )
    conn.execute("UPDATE workflow SET updated_at = ? WHERE id = ?", (now, workflow_id))
    return {"id": revision_id, "workflow_id": workflow_id, "revision": revision,
            "base_revision": base_revision, "content_hash": graph.content_hash(),
            "created_at": now, "created_by": actor, "validation": report.to_dict()}


def get_workflow(conn: sqlite3.Connection, workflow_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM workflow WHERE id = ?", (workflow_id,)).fetchone()
    if row is None:
        return None
    out = dict(row)
    head = conn.execute(
        "SELECT * FROM workflow_revision WHERE workflow_id = ? ORDER BY revision DESC LIMIT 1",
        (workflow_id,),
    ).fetchone()
    out["head_revision"] = dict(head) if head else None
    if head:
        out["head_graph"] = json.loads(head["graph"])
    return out


def list_workflows(conn: sqlite3.Connection, *, limit: int = 50) -> list[dict[str, Any]]:
    rows = conn.execute(
        "SELECT w.*, (SELECT MAX(revision) FROM workflow_revision r WHERE r.workflow_id = w.id)"
        " AS head_revision FROM workflow w ORDER BY w.updated_at DESC LIMIT ?",
        (max(1, min(int(limit), 200)),),
    ).fetchall()
    return [dict(r) for r in rows]


def set_status(conn: sqlite3.Connection, workflow_id: str, status: str, *, reason: str,
               actor: str, source: str = "tool") -> dict[str, Any]:
    """Our workflow status column — not ``tasks.status`` (I2). A reason is mandatory: a state change
    we cannot explain is labelled, not hidden."""
    from . import events as events_mod
    from .model import WORKFLOW_STATUSES

    if status not in WORKFLOW_STATUSES:
        raise ValueError(f"unknown workflow status {status!r}")
    now = utc_now()
    cur = conn.execute("UPDATE workflow SET status = ?, updated_at = ? WHERE id = ?",
                       (status, now, workflow_id))
    cursor = events_mod.append_event(
        conn, source=source, source_ref=reason, type=f"workflow.status.{status}",
        workflow_id=workflow_id, actor=actor, reason=reason,
        payload={"from_status_read": True},
    )
    return {"workflow_id": workflow_id, "status": status, "updated": bool(cur.rowcount),
            "event_id": cursor}


VERDICTS = ("accepted", "changes_needed")


def record_verdict(conn: sqlite3.Connection, *, workflow_id: str, verdict: str, note: str, decided_by: str,
                   door: str, revision: int) -> dict[str, Any]:
    """Append a person's verdict on the end result. The latest row is the one that counts."""
    if verdict not in VERDICTS:
        raise ValueError(f"unknown verdict {verdict!r}")
    now = utc_now()
    cur = conn.execute("INSERT INTO acceptance (workflow_id, verdict, note, decided_by, door, revision, decided_at)"
                       " VALUES (?, ?, ?, ?, ?, ?, ?)", (workflow_id, verdict, note, decided_by, door, revision, now))
    return {"id": int(cur.lastrowid or 0), "workflow_id": workflow_id, "verdict": verdict, "note": note,
            "decided_by": decided_by, "door": door, "revision": revision, "decided_at": now}


def verdicts(conn: sqlite3.Connection, workflow_id: str, limit: int = 20) -> list[dict[str, Any]]:
    """A workflow's verdicts, newest first."""
    return [dict(r) for r in conn.execute(
        "SELECT id, verdict, note, decided_by, door, revision, decided_at FROM acceptance WHERE workflow_id = ?"
        " ORDER BY id DESC LIMIT ?", (workflow_id, limit)).fetchall()]


def pin_board(conn: sqlite3.Connection, workflow_id: str, board: str, *, reason: str, actor: str,
              source: str = "tool") -> bool:
    """Record the board a workflow's cards live on, once (I7). Only an unpinned workflow is written: a pin is
    never moved, because the cards already on the old board would not move with it. True when it wrote."""
    from . import events as events_mod

    cur = conn.execute("UPDATE workflow SET board = ?, updated_at = ? WHERE id = ? AND (board IS NULL OR board = '')",
                       (board, utc_now(), workflow_id))
    if not cur.rowcount:
        return False
    events_mod.append_event(conn, source=source, source_ref=reason, type="workflow.board.pinned",
                            workflow_id=workflow_id, board=board, actor=actor, reason=reason,
                            payload={"board": board})
    return True


# --- policy -------------------------------------------------------------------

def default_policy() -> tuple[str, policy_mod.Limits]:
    """The safe default, returned rather than written: a reader must not create rows."""
    return policy_mod.MANUAL, policy_mod.Limits()


def get_policy(conn: sqlite3.Connection, workflow_id: str) -> dict[str, Any]:
    row = conn.execute("SELECT * FROM policy WHERE workflow_id = ?", (workflow_id,)).fetchone()
    if row is None:
        row = conn.execute("SELECT * FROM policy WHERE workflow_id = ?", (GLOBAL_POLICY,)).fetchone()
    if row is None:
        mode, limits = default_policy()
        return {"workflow_id": workflow_id, "mode": mode, "limits": json.loads(limits.to_json()),
                "unattended": False, "source": "default", "updated_at": None, "updated_by": None}
    return {"workflow_id": row["workflow_id"], "mode": row["mode"],
            "limits": json.loads(row["limits"] or "{}"), "unattended": bool(row["unattended"]),
            "source": "stored", "updated_at": row["updated_at"], "updated_by": row["updated_by"]}


def set_policy(conn: sqlite3.Connection, workflow_id: str, *, mode: str,
               limits: policy_mod.Limits | Mapping[str, Any] | None = None, actor: str,
               unattended: bool = False) -> dict[str, Any]:
    if mode not in policy_mod.MODES:
        raise ValueError(f"unknown autonomy mode {mode!r}")
    if unattended and mode != policy_mod.UNATTENDED:
        raise ValueError("the cron advisor flag is only meaningful in Unattended mode")
    resolved = limits if isinstance(limits, policy_mod.Limits) else policy_mod.Limits.from_json(limits)
    now = utc_now()
    conn.execute(
        "INSERT INTO policy (workflow_id, mode, limits, unattended, updated_at, updated_by)"
        " VALUES (?, ?, ?, ?, ?, ?)"
        " ON CONFLICT(workflow_id) DO UPDATE SET mode=excluded.mode, limits=excluded.limits,"
        " unattended=excluded.unattended, updated_at=excluded.updated_at, updated_by=excluded.updated_by",
        (workflow_id, mode, resolved.to_json(), 1 if unattended else 0, now, actor),
    )
    return {"workflow_id": workflow_id, "mode": mode, "limits": json.loads(resolved.to_json()),
            "unattended": unattended, "updated_at": now, "updated_by": actor}


def record_decision(conn: sqlite3.Connection, decision: policy_mod.Decision, *, workflow_id: str,
                    context: Mapping[str, Any] | None = None) -> int:
    """One audit row per decision — denials included (I5)."""
    cur = conn.execute(
        "INSERT INTO policy_decision (workflow_id, action, mode, allowed, reason, context, decided_at)"
        " VALUES (?, ?, ?, ?, ?, ?, ?)",
        (workflow_id, decision.action, decision.mode, 1 if decision.allowed else 0, decision.reason,
         canonical_json({"requires": list(decision.requires),
                         "limits_breached": list(decision.limits_breached),
                         "context": dict(context or {})}), utc_now()),
    )
    return int(cur.lastrowid or 0)


# --- who works on which node ----------------------------------------------------

CHOICE_ACTIVE = "active"
CHOICE_SUPERSEDED = "superseded"


def record_assignment(conn: sqlite3.Connection, *, workflow_id: str, node_id: str, assignee: str,
                      revision: int, chosen_by: str, door: str,
                      source_ref: str = "") -> dict[str, Any]:
    """Record that *this* person named *that* agent for *this* node, against *this* revision.

    A choice is not a graph edit. The node's own `assignee` field stays what the plan says; this row is
    the separate fact that a human picked somebody just now, which is the only honest evidence for the
    `user_choice` requirement (§ 10) — and it is why the choice carries the revision it was made against.
    A choice about revision 3 does not speak for revision 7, and a caller that treats it as if it did
    would be inventing a decision nobody made.

    One active choice per `(workflow, node)`, enforced by a partial unique index: the previous one is
    marked superseded rather than deleted, so "who did we think should do this, and when did we change our
    minds" stays answerable from the database.
    """
    previous = conn.execute(
        "SELECT id, assignee FROM assignment_choice WHERE workflow_id = ? AND node_id = ?"
        " AND state = ?", (workflow_id, node_id, CHOICE_ACTIVE)).fetchone()
    if previous:
        conn.execute("UPDATE assignment_choice SET state = ? WHERE id = ?",
                     (CHOICE_SUPERSEDED, int(previous["id"])))
    cur = conn.execute(
        "INSERT INTO assignment_choice (workflow_id, node_id, assignee, revision, chosen_by, door,"
        " source_ref, state, chosen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (workflow_id, node_id, assignee, int(revision), chosen_by or "user", door, source_ref,
         CHOICE_ACTIVE, utc_now()))
    return {"id": int(cur.lastrowid or 0), "node_id": node_id, "assignee": assignee,
            "revision": int(revision), "replaced": dict(previous) if previous else None}


def active_assignment(conn: sqlite3.Connection, workflow_id: str,
                      node_id: str) -> dict[str, Any] | None:
    row = conn.execute(
        "SELECT * FROM assignment_choice WHERE workflow_id = ? AND node_id = ? AND state = ?",
        (workflow_id, node_id, CHOICE_ACTIVE)).fetchone()
    return dict(row) if row else None


def supersede_assignment(conn: sqlite3.Connection, workflow_id: str, node_id: str,
                         *, reason: str = "") -> dict[str, Any] | None:
    """Withdraw the current choice. The row stays; only its state changes."""
    current = active_assignment(conn, workflow_id, node_id)
    if current:
        conn.execute("UPDATE assignment_choice SET state = ? WHERE id = ?",
                     (CHOICE_SUPERSEDED, int(current["id"])))
        current["superseded_reason"] = reason
    return current


def list_assignments(conn: sqlite3.Connection, workflow_id: str, *,
                     state: str | None = None) -> list[dict[str, Any]]:
    if state:
        rows = conn.execute(
            "SELECT * FROM assignment_choice WHERE workflow_id = ? AND state = ?"
            " ORDER BY node_id, id DESC", (workflow_id, state)).fetchall()
    else:
        rows = conn.execute(
            "SELECT * FROM assignment_choice WHERE workflow_id = ? ORDER BY node_id, id DESC",
            (workflow_id,)).fetchall()
    return [dict(r) for r in rows]


def recent_decisions(conn: sqlite3.Connection, workflow_id: str, *, limit: int = 20) -> list[dict[str, Any]]:
    rows = conn.execute(
        "SELECT * FROM policy_decision WHERE workflow_id = ? ORDER BY id DESC LIMIT ?",
        (workflow_id, max(1, min(int(limit), 100))),
    ).fetchall()
    return [dict(r) for r in rows]


# --- projects -------------------------------------------------------------------
# A project is what a person manages; a workflow is one plan inside it. The one rule that shapes this
# whole section: deleting a project removes our rows and nothing else. No Kanban task, no workflow
# revision, no repository, no agent profile — those belong to someone else's database or to the disk,
# and a delete that reaches them is unrecoverable for whoever pressed it.

PROJECT_ACTIVE = "active"
PROJECT_ARCHIVED = "archived"


def _project_row(row: Mapping[str, Any]) -> dict[str, Any]:
    out = dict(row)
    out["policy_limits"] = json.loads(out.get("policy_limits") or "{}")
    return out


def create_project(conn: sqlite3.Connection, *, name: str, goal: str | None = None,
                   description: str | None = None, repo_path: str | None = None) -> dict[str, Any]:
    if not str(name or "").strip():
        raise ValueError("a project needs a name")
    project_id = new_id("pr")
    now = utc_now()
    conn.execute(
        "INSERT INTO project (project_id, name, description, goal, status, status_reason,"
        " created_at, last_activity, archived_at, repo_path, policy_mode, policy_limits)"
        " VALUES (?, ?, ?, ?, ?, NULL, ?, ?, NULL, ?, ?, '{}')",
        (project_id, str(name).strip(), description or "", goal or "", PROJECT_ACTIVE, now, now,
         repo_path, policy_mod.MANUAL),
    )
    return get_project(conn, project_id) or {}


def get_project(conn: sqlite3.Connection, project_id: str) -> dict[str, Any] | None:
    row = conn.execute("SELECT * FROM project WHERE project_id = ?", (project_id,)).fetchone()
    return _project_row(row) if row is not None else None


def list_projects(conn: sqlite3.Connection, *, include_archived: bool = False) -> list[dict[str, Any]]:
    sql = "SELECT * FROM project"
    params: list[Any] = []
    if not include_archived:
        sql += " WHERE status = ?"
        params.append(PROJECT_ACTIVE)
    sql += " ORDER BY last_activity DESC, name ASC"
    return [_project_row(r) for r in conn.execute(sql, params).fetchall()]


def archive_project(conn: sqlite3.Connection, project_id: str, *, reason: str | None = None
                    ) -> dict[str, Any]:
    now = utc_now()
    cur = conn.execute(
        "UPDATE project SET status = ?, status_reason = ?, archived_at = ?, last_activity = ?"
        " WHERE project_id = ?",
        (PROJECT_ARCHIVED, reason, now, now, project_id))
    if not cur.rowcount:
        raise KeyError(project_id)
    return get_project(conn, project_id) or {}


def restore_project(conn: sqlite3.Connection, project_id: str) -> dict[str, Any]:
    now = utc_now()
    cur = conn.execute(
        "UPDATE project SET status = ?, status_reason = NULL, archived_at = NULL,"
        " last_activity = ? WHERE project_id = ?",
        (PROJECT_ACTIVE, now, project_id))
    if not cur.rowcount:
        raise KeyError(project_id)
    return get_project(conn, project_id) or {}


def link_workflow(conn: sqlite3.Connection, project_id: str, workflow_id: str) -> None:
    """Attach one workflow to one project. Idempotent: linking twice is not an error."""
    conn.execute(
        "INSERT OR IGNORE INTO project_workflow (project_id, workflow_id, linked_at)"
        " VALUES (?, ?, ?)", (project_id, workflow_id, utc_now()))


def unlink_workflow(conn: sqlite3.Connection, project_id: str, workflow_id: str) -> bool:
    """Detach one workflow from one project. Returns whether a link existed.

    The workflow itself is untouched — this removes a row from the join table and nothing else, which is
    why the caller can report it honestly instead of pretending something was deleted.
    """
    cur = conn.execute(
        "DELETE FROM project_workflow WHERE project_id = ? AND workflow_id = ?",
        (project_id, workflow_id))
    return bool(cur.rowcount)


def projects_for_workflow(conn: sqlite3.Connection, workflow_id: str) -> list[str]:
    rows = conn.execute(
        "SELECT project_id FROM project_workflow WHERE workflow_id = ? ORDER BY project_id",
        (workflow_id,)).fetchall()
    return [str(r["project_id"]) for r in rows]


def delete_project(conn: sqlite3.Connection, project_id: str) -> dict[str, Any]:
    """Remove the project and its links, and report which workflows it kept.

    ``kept_workflows`` is part of the answer rather than an implementation detail: the person who
    pressed delete is entitled to know that the plans survived, and the pane can say so instead of
    leaving them to wonder.
    """
    if get_project(conn, project_id) is None:
        raise KeyError(project_id)
    kept = [str(r["workflow_id"]) for r in conn.execute(
        "SELECT workflow_id FROM project_workflow WHERE project_id = ? ORDER BY workflow_id",
        (project_id,)).fetchall()]
    conn.execute("DELETE FROM project_workflow WHERE project_id = ?", (project_id,))
    # Every other row of ours that is scoped to this project goes with it: its setting overrides (they
    # would be unreadable without the project, and revive if an id were ever reused) and its planning
    # runs (they would point at nothing). Global settings and the plans themselves are not the project's.
    removed_settings = conn.execute("DELETE FROM setting WHERE scope = ?", (project_id,)).rowcount
    removed_runs = conn.execute("DELETE FROM project_run WHERE project_id = ?", (project_id,)).rowcount
    conn.execute("DELETE FROM project WHERE project_id = ?", (project_id,))
    return {"project_id": project_id, "kept_workflows": kept,
            "removed_settings": int(removed_settings), "removed_runs": int(removed_runs)}
