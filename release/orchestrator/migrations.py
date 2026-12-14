"""Ordered, additive schema migrations for the plugin database.

Every table here is ours. Nothing in this file creates, reads or mutates a Kanban column: tasks,
dependencies, claims and dispatch belong to Hermes (ARCHITECTURE.md § 4). Where a row refers to
Kanban it stores the id plus a ``seen_at`` and the source that produced it, never a copy we then
believe.

Migration discipline: append a numbered entry, never edit an applied one. ``schema_version`` records
what ran, so an old install upgrades in place and a fresh install replays the whole list.
"""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from typing import Callable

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

LATEST_VERSION = MIGRATIONS[-1][0]


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def current_version(conn: sqlite3.Connection) -> int:
    try:
        row = conn.execute("SELECT MAX(version) FROM schema_version").fetchone()
    except sqlite3.OperationalError:
        return 0  # no bookkeeping table yet: a database we have not created
    return int(row[0]) if row and row[0] is not None else 0


def apply_migrations(conn: sqlite3.Connection) -> int:
    """Bring the database to :data:`LATEST_VERSION`. Idempotent and safe from any process.

    Runs under ``BEGIN IMMEDIATE`` with the module's lock retry, because a gateway process and a CLI
    process can open the same file at the same moment.
    """
    from .db import write_tx

    if current_version(conn) >= LATEST_VERSION:
        return LATEST_VERSION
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
