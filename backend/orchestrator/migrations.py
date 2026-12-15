"""Ordered, additive schema migrations for the plugin database.

Every table here is ours. Nothing in this file creates, reads or mutates a Kanban column: tasks,
dependencies, claims and dispatch belong to Hermes (ARCHITECTURE.md § 4). Where a row refers to
Kanban it stores the id plus a ``seen_at`` and the source that produced it, never a copy we then
believe.

Migration discipline: append a numbered entry, never edit an applied one. ``schema_version`` records
what ran, so an old install upgrades in place and a fresh install replays the whole list.
"""

from __future__ import annotations

import logging
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

logger = logging.getLogger(__name__)

MIGRATIONS: list[tuple[int, str, str | Callable[[sqlite3.Connection], None]]] = []


def _migration(sql: str) -> Callable[[sqlite3.Connection], None]:
    def run(conn: sqlite3.Connection) -> None:
        conn.executescript(sql)

    return run


# 1 — the log first: everything else can be re-derived from it, this cannot.
MIGRATIONS.append((1, "event log + schema bookkeeping", _migration("""
CREATE TABLE IF NOT EXISTS schema_version (
    version     INTEGER PRIMARY KEY,
    name        TEXT NOT NULL,
    applied_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS event (
    id              INTEGER PRIMARY KEY,           -- the cursor clients page on
    ts              TEXT NOT NULL,                 -- ISO-8601 UTC
    source          TEXT NOT NULL,                 -- hook|tool|rpc|cron|ui|reconciler
    source_ref      TEXT,                          -- hook name / tool name / rpc name, verbatim
    workflow_id     TEXT,
    node_id         TEXT,
    kanban_task_id  TEXT,
    run_id          TEXT,
    board           TEXT,
    session_id      TEXT,
    profile         TEXT,
    host            TEXT,
    type            TEXT NOT NULL,
    actor           TEXT NOT NULL DEFAULT 'unknown',
    reason          TEXT,                          -- quoted from the source, never inferred
    payload         TEXT NOT NULL DEFAULT '{}',    -- JSON, redacted before insert
    honesty         TEXT NOT NULL DEFAULT '{}'     -- JSON: generated_at, evidence, gaps, confidence
);
CREATE INDEX IF NOT EXISTS event_workflow_cursor ON event (workflow_id, id);
CREATE INDEX IF NOT EXISTS event_task            ON event (kanban_task_id, id);
CREATE INDEX IF NOT EXISTS event_type_cursor     ON event (type, id);
""")))

# 2 — workflow definitions as immutable revisions, plus the apply ledger.
MIGRATIONS.append((2, "workflow revisions and bindings", _migration("""
CREATE TABLE IF NOT EXISTS workflow (
    id          TEXT PRIMARY KEY,
    key         TEXT NOT NULL,
    title       TEXT NOT NULL,
    board       TEXT,
    status      TEXT NOT NULL DEFAULT 'draft',     -- draft|validated|running|paused|blocked|completed|abandoned
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS workflow_key ON workflow (key);

CREATE TABLE IF NOT EXISTS workflow_revision (
    id             TEXT PRIMARY KEY,
    workflow_id    TEXT NOT NULL REFERENCES workflow(id) ON DELETE CASCADE,
    revision       INTEGER NOT NULL,
    base_revision  INTEGER,                        -- optimistic-concurrency token
    content_hash   TEXT NOT NULL,                  -- sha256 of the canonical graph JSON
    graph          TEXT NOT NULL,                  -- canonical graph JSON (nodes + edges)
    created_at     TEXT NOT NULL,
    created_by     TEXT NOT NULL,
    applied_at     TEXT,
    applied_op_id  TEXT,
    UNIQUE (workflow_id, revision)
);

CREATE TABLE IF NOT EXISTS node_task_binding (
    workflow_id     TEXT NOT NULL,
    node_id         TEXT NOT NULL,
    kanban_task_id  TEXT NOT NULL,
    board           TEXT,
    op_id           TEXT NOT NULL,
    bound_at        TEXT NOT NULL,
    PRIMARY KEY (workflow_id, node_id)
);
CREATE INDEX IF NOT EXISTS binding_task ON node_task_binding (kanban_task_id);

-- Create-intent written before any Kanban call, so a crash between create and bind is recoverable.
CREATE TABLE IF NOT EXISTS node_task_intent (
    op_id                TEXT PRIMARY KEY,
    workflow_id          TEXT NOT NULL,
    node_id              TEXT NOT NULL,
    deterministic_title  TEXT NOT NULL,
    marker               TEXT NOT NULL,             -- comment text left on the created task
    status               TEXT NOT NULL,             -- planned|created|bound|orphaned
    kanban_task_id       TEXT,
    created_at           TEXT NOT NULL,
    updated_at           TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS idempotency_key (
    op_id         TEXT PRIMARY KEY,
    caller        TEXT NOT NULL,
    request_hash  TEXT NOT NULL,                   -- same op_id + different hash is a conflict
    state         TEXT NOT NULL,                   -- started|done|failed
    result        TEXT,
    error         TEXT,
    created_at    TEXT NOT NULL,
    completed_at  TEXT
);
""")))

# 3 — attempts, policy + its audit trail, attention items, projection cache, preflight.
MIGRATIONS.append((3, "attempts, policy, attention, projection, preflight", _migration("""
CREATE TABLE IF NOT EXISTS attempt (
    id              INTEGER PRIMARY KEY,
    workflow_id     TEXT NOT NULL,
    node_id         TEXT NOT NULL,
    kanban_task_id  TEXT,
    run_id          TEXT,
    outcome         TEXT NOT NULL,                 -- observed outcome, quoted or native
    reason          TEXT,
    recovery        INTEGER NOT NULL DEFAULT 0,    -- 1 when this attempt followed our recovery child
    evidence        TEXT NOT NULL DEFAULT '{}',
    observed_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS attempt_node ON attempt (workflow_id, node_id, id);

CREATE TABLE IF NOT EXISTS policy (
    workflow_id   TEXT PRIMARY KEY,                -- 'global' is the default row
    mode          TEXT NOT NULL,                   -- manual|assisted|autonomous|unattended
    limits        TEXT NOT NULL DEFAULT '{}',      -- hard limits JSON (ARCHITECTURE.md § 10)
    unattended    INTEGER NOT NULL DEFAULT 0,      -- 1 only with an accepted cron advisor job
    updated_at    TEXT NOT NULL,
    updated_by    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS policy_decision (
    id           INTEGER PRIMARY KEY,
    workflow_id  TEXT NOT NULL,
    action       TEXT NOT NULL,
    mode         TEXT NOT NULL,
    allowed      INTEGER NOT NULL,
    reason       TEXT NOT NULL,
    context      TEXT NOT NULL DEFAULT '{}',
    decided_at   TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS decision_workflow ON policy_decision (workflow_id, id);

CREATE TABLE IF NOT EXISTS attention (
    id              INTEGER PRIMARY KEY,
    workflow_id     TEXT NOT NULL,
    node_id         TEXT,
    kanban_task_id  TEXT,
    cause_class     TEXT NOT NULL,                 -- dedupe key with node_id
    problem         TEXT NOT NULL,
    observed_cause  TEXT NOT NULL,
    tried           TEXT NOT NULL DEFAULT '[]',
    options         TEXT NOT NULL DEFAULT '[]',
    recommendation  TEXT,
    mode_context    TEXT,
    state           TEXT NOT NULL DEFAULT 'open',  -- open|resolved|dismissed
    created_at      TEXT NOT NULL,
    resolved_at     TEXT,
    resolution      TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS attention_open
    ON attention (workflow_id, node_id, cause_class) WHERE state = 'open';

-- Our read of Kanban, with the moment we read it. Never a substitute for reading again.
CREATE TABLE IF NOT EXISTS projection (
    workflow_id     TEXT NOT NULL,
    node_id         TEXT NOT NULL,
    kanban_task_id  TEXT,
    kanban_status   TEXT,
    lease_state     TEXT,
    derived_state   TEXT NOT NULL,
    basis           TEXT NOT NULL,                 -- read|hook|inferred
    seen_at         TEXT NOT NULL,
    PRIMARY KEY (workflow_id, node_id)
);

CREATE TABLE IF NOT EXISTS preflight (
    id          TEXT PRIMARY KEY,
    component   TEXT NOT NULL,
    capability  TEXT NOT NULL,
    status      TEXT NOT NULL,                     -- ok|degraded|missing|refused|unknown
    detail      TEXT NOT NULL,
    evidence    TEXT NOT NULL,
    fallback    TEXT,
    checked_at  TEXT NOT NULL
);
""")))

MIGRATIONS.append((4, "agent assignment choices", _migration("""
CREATE TABLE IF NOT EXISTS assignment_choice (
    id          INTEGER PRIMARY KEY,
    workflow_id TEXT NOT NULL,
    node_id     TEXT NOT NULL,
    assignee    TEXT NOT NULL,
    revision    INTEGER NOT NULL,          -- the head the choice was made against
    chosen_by   TEXT NOT NULL,             -- who said it, read from the Origin
    door        TEXT NOT NULL,             -- ui|tool: the door is the evidence for user_choice
    source_ref  TEXT NOT NULL DEFAULT '',  -- rpc:assign_agent / tool:... where it was said
    state       TEXT NOT NULL DEFAULT 'active',  -- active|superseded: history is not overwritten
    chosen_at   TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS assignment_active
    ON assignment_choice (workflow_id, node_id) WHERE state = 'active';
CREATE INDEX IF NOT EXISTS assignment_workflow ON assignment_choice (workflow_id, node_id, id);
""")))

# 5 — a project is what a person manages; a workflow is one plan inside it. Two tables, and the only
# rule that matters: deleting a project removes OUR rows. No Kanban task, no revision, no repository.
MIGRATIONS.append((5, "projects", _migration("""
CREATE TABLE IF NOT EXISTS project (
    project_id    TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    description   TEXT NOT NULL DEFAULT '',
    goal          TEXT NOT NULL DEFAULT '',
    status        TEXT NOT NULL DEFAULT 'active',   -- active|archived
    status_reason TEXT,                             -- why it was archived, in the user's words
    created_at    TEXT NOT NULL,
    last_activity TEXT NOT NULL,
    archived_at   TEXT,
    repo_path     TEXT,
    policy_mode   TEXT NOT NULL DEFAULT 'manual',
    policy_limits TEXT NOT NULL DEFAULT '{}'
);
CREATE TABLE IF NOT EXISTS project_workflow (
    project_id  TEXT NOT NULL,
    workflow_id TEXT NOT NULL,
    linked_at   TEXT NOT NULL,
    PRIMARY KEY (project_id, workflow_id)
);
CREATE INDEX IF NOT EXISTS project_workflow_workflow ON project_workflow (workflow_id);
""")))

# 6 — settings (global defaults + per-project overrides) and planning runs. A setting is a declared key
# (`settings.SPEC`); the table only stores values a person chose, so "no row" always means "the default".
# A planning run records which Hermes session was asked to plan which project, so the pane can show it
# after a restart instead of forgetting that an agent is working on the brief.
MIGRATIONS.append((6, "settings and planning runs", _migration("""
CREATE TABLE IF NOT EXISTS setting (
    scope      TEXT NOT NULL,                 -- 'global' or a project_id
    key        TEXT NOT NULL,
    value      TEXT NOT NULL,                 -- JSON, validated against settings.SPEC before writing
    updated_at TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    PRIMARY KEY (scope, key)
);
CREATE TABLE IF NOT EXISTS project_run (
    run_id      TEXT PRIMARY KEY,
    project_id  TEXT NOT NULL,
    session_id  TEXT,                         -- the Hermes session that received the brief, once known
    state       TEXT NOT NULL,                -- requested|submitted|failed
    brief_hash  TEXT NOT NULL,                -- which version of the brief was sent
    detail      TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS project_run_project ON project_run (project_id, created_at);
""")))

# 7 — a person's verdict on a workflow's end result (1.0.0 R9, A17). A human statement, kept as one: who said it,
# through which door, about which revision, and when. Append-only; the latest row is the verdict that counts.
MIGRATIONS.append((7, "acceptance verdicts", _migration("""
CREATE TABLE IF NOT EXISTS acceptance (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    workflow_id TEXT NOT NULL,
    verdict     TEXT NOT NULL,                -- accepted|changes_needed
    note        TEXT NOT NULL DEFAULT '',
    decided_by  TEXT NOT NULL,
    door        TEXT NOT NULL,                -- ui: only a person records a verdict
    revision    INTEGER NOT NULL,
    decided_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS acceptance_workflow ON acceptance (workflow_id, id);
""")))

LATEST_VERSION = MIGRATIONS[-1][0]


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def current_version(conn: sqlite3.Connection) -> int:
    try:
        row = conn.execute("SELECT MAX(version) FROM schema_version").fetchone()
    except sqlite3.OperationalError:
        return 0  # no bookkeeping table yet: a database we have not created
    return int(row[0]) if row and row[0] is not None else 0


#: Where a copy of an older database is kept before it is migrated, next to the database itself.
BACKUP_DIR = "backups"
#: How many of those copies are kept (the newest).
BACKUPS_KEPT = 3
#: What the last copy attempt did, for the preflight and the diagnostics bundle.
LAST_BACKUP: dict[str, object] = {}


def _database_file(conn: sqlite3.Connection) -> Path | None:
    for row in conn.execute("PRAGMA database_list").fetchall():
        if row[1] == "main" and row[2]:
            return Path(row[2])
    return None


#: How many copies made on request are kept (the newest); separate from the copies before migrations.
MANUAL_BACKUPS_KEPT = 5


def backup_now(*, stamp: str | None = None) -> dict[str, object]:
    """A copy of the plugin database on request, next to the copies taken before migrations: SQLite's online
    backup (consistent while the gateway writes), named ``<db>-manual-<UTC time>.db``; the newest
    ``MANUAL_BACKUPS_KEPT`` are kept, and the migration copies are never touched. Restoring is a file copy with
    the gateway stopped (README)."""
    from . import db as db_mod  # local: db imports this module
    conn = db_mod.connect()
    try:
        source = _database_file(conn)
        if source is None:
            return {"ok": False, "error": "the database has no file (an in-memory database cannot be backed up)"}
        folder = source.parent / BACKUP_DIR
        when = stamp or datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        target = folder / f"{source.stem}-manual-{when}.db"
        try:
            folder.mkdir(parents=True, exist_ok=True)
            copy = sqlite3.connect(target)
            try:
                conn.backup(copy)
            finally:
                copy.close()
        except Exception as exc:
            return {"ok": False, "error": f"the copy failed: {type(exc).__name__}: {exc}"}
    finally:
        conn.close()
    for old in sorted(folder.glob(f"{source.stem}-manual-*.db"), key=lambda p: p.name, reverse=True)[MANUAL_BACKUPS_KEPT:]:
        try:
            old.unlink()
        except OSError:
            pass
    return {"ok": True, "file": target.name, "bytes": target.stat().st_size, "folder": BACKUP_DIR}


def backup_before_migrating(conn: sqlite3.Connection, version: int) -> Path | None:
    """Copy an existing database before a migration changes it: SQLite's online backup, so the copy is
    consistent even while another process reads. A new database (version 0) has nothing to lose and is not
    copied. A failed copy is logged and recorded, and the migration goes on — a full disk would stop it anyway,
    and refusing to start would leave the person with no orchestrator at all."""
    if version <= 0:
        return None
    source = _database_file(conn)
    if source is None:
        return None
    folder = source.parent / BACKUP_DIR
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    target = folder / f"{source.stem}-schema{version}-{stamp}.db"
    try:
        folder.mkdir(parents=True, exist_ok=True)
        copy = sqlite3.connect(target)
        try:
            conn.backup(copy)
        finally:
            copy.close()
    except Exception as exc:
        LAST_BACKUP.clear()
        LAST_BACKUP.update(ok=False, error=f"{type(exc).__name__}: {exc}", schema=version)
        logger.warning("could not copy the database before migrating it from schema %s: %s", version, exc)
        return None
    for old in sorted(folder.glob(f"{source.stem}-schema*.db"), key=lambda p: p.name.rsplit("-", 1)[-1],
                      reverse=True)[BACKUPS_KEPT:]:
        try:
            old.unlink()
        except OSError:
            pass
    LAST_BACKUP.clear()
    LAST_BACKUP.update(ok=True, file=target.name, schema=version)
    logger.info("copied the database to %s before migrating it from schema %s", target, version)
    return target


def apply_migrations(conn: sqlite3.Connection) -> int:
    """Bring the database to :data:`LATEST_VERSION`. Idempotent and safe from any process.

    Runs under ``BEGIN IMMEDIATE`` with the module's lock retry, because a gateway process and a CLI
    process can open the same file at the same moment.
    """
    from .db import write_tx

    found = current_version(conn)
    if found >= LATEST_VERSION:
        return LATEST_VERSION
    backup_before_migrating(conn, found)
    with write_tx(conn) as tx:
        tx.execute(
            "CREATE TABLE IF NOT EXISTS schema_version ("
            "version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL)"
        )
        have = current_version(tx)
        for version, name, runner in MIGRATIONS:
            if version <= have or version > LATEST_VERSION:
                # The cap is what makes the declared number mean something: a process must never leave a
                # database on a schema it does not claim to understand, even if the list and the constant
                # ever drift apart. In practice they cannot (LATEST_VERSION is the last entry), and the
                # upgrade test patches both to prove the older schema really is what gets applied.
                continue
            runner(tx)
            tx.execute(
                "INSERT INTO schema_version (version, name, applied_at) VALUES (?, ?, ?)",
                (version, name, utc_now()),
            )
    return LATEST_VERSION


def status(conn: sqlite3.Connection) -> dict[str, object]:
    return {"current": current_version(conn), "latest": LATEST_VERSION,
            "up_to_date": current_version(conn) >= LATEST_VERSION}
