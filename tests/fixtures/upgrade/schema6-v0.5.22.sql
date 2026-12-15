-- Written by hermes-orchestrator 0.5.22 (commit 8fba89b) via tools/make_upgrade_fixture.py.
-- workflow wf_329b8fc00bc8, 1 card(s) created through the stub board.
BEGIN TRANSACTION;
CREATE TABLE assignment_choice (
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
CREATE TABLE attempt (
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
CREATE TABLE attention (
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
CREATE TABLE event (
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
INSERT INTO "event" VALUES(1,'2026-12-15T08:36:24+00:00','ui','rpc:upgrade-fixture','wf_329b8fc00bc8',NULL,NULL,NULL,'default',NULL,NULL,NULL,'orchestrator.workflow.defined','user','stored revision 1 of upgrade-plan: 3 node(s), 2 edge(s)','{"base_revision":0,"content_hash":"1a55d616de2e655f476297bfdd1ae4229764230350ebe0aa4f37b7443f8ea83c","created_workflow":true,"edges":2,"key":"upgrade-plan","nodes":3,"revision":1,"title":"Upgrade plan"}','{"confidence":"observed","evidence":["rpc:upgrade-fixture"],"gaps":[],"generated_at":"2026-12-15T08:36:24+00:00"}');
INSERT INTO "event" VALUES(2,'2026-12-15T08:36:24+00:00','ui','rpc:upgrade-fixture','wf_329b8fc00bc8',NULL,NULL,NULL,'default',NULL,NULL,NULL,'orchestrator.workflow.defined','user','stored revision 2 of upgrade-plan: 3 node(s), 2 edge(s)','{"base_revision":1,"content_hash":"a8b578921f33d58da888d07ad88261a792306db5878b15e50d2fff36e0288a43","created_workflow":false,"edges":2,"key":"upgrade-plan","nodes":3,"revision":2,"title":"Upgrade plan"}','{"confidence":"observed","evidence":["rpc:upgrade-fixture"],"gaps":[],"generated_at":"2026-12-15T08:36:24+00:00"}');
INSERT INTO "event" VALUES(3,'2026-12-15T08:36:24+00:00','ui','rpc:upgrade-fixture','wf_329b8fc00bc8','draft','t_old1',NULL,'default',NULL,NULL,NULL,'orchestrator.task.created','user','created t_old1 for node draft on board ''default''','{"assignee":"default","board":"default","content_hash":"a8b578921f33d58da888d07ad88261a792306db5878b15e50d2fff36e0288a43","earlier_unresolved_attempts":[],"gated":null,"gated_by":null,"kanban_key":"hermes-orchestrator:create:d63587c13686df973e8299e402147419","marker":"hermes-orchestrator:wf_329b8fc00bc8:draft:a8b578921f33","op_id":"0dd321896937b05079f7b31299d42dee","revision":2,"status":null}','{"confidence":"observed","evidence":["rpc:upgrade-fixture"],"gaps":[],"generated_at":"2026-12-15T08:36:24+00:00"}');
INSERT INTO "event" VALUES(4,'2026-12-15T08:36:24+00:00','ui','first Kanban task created through rpc:upgrade-fixture','wf_329b8fc00bc8',NULL,NULL,NULL,NULL,NULL,NULL,NULL,'workflow.status.running','user','first Kanban task created through rpc:upgrade-fixture','{"from_status_read":true}','{"confidence":"observed","evidence":["first Kanban task created through rpc:upgrade-fixture"],"gaps":[],"generated_at":"2026-12-15T08:36:24+00:00"}');
INSERT INTO "event" VALUES(5,'2026-12-15T08:36:24+00:00','ui','paused before the upgrade','wf_329b8fc00bc8',NULL,NULL,NULL,NULL,NULL,NULL,NULL,'workflow.status.paused','user','paused before the upgrade','{"from_status_read":true}','{"confidence":"observed","evidence":["paused before the upgrade"],"gaps":[],"generated_at":"2026-12-15T08:36:24+00:00"}');
INSERT INTO "event" VALUES(6,'2026-12-15T08:36:24+00:00','ui','rpc:upgrade-fixture','wf_329b8fc00bc8',NULL,NULL,NULL,'default',NULL,NULL,NULL,'orchestrator.control.paused','user','paused before the upgrade','{"board_still_dispatches":true,"from_status":"running","kanban_writes":"none","resume_basis":null,"scope":"Paused means this plugin will not create or change Kanban work for this workflow. It does not stop Hermes'' dispatcher from dispatching tasks that are already ready — that engine is the host''s, and taking it over would be a second scheduler (ARCHITECTURE.md § 9).","to_status":"paused"}','{"confidence":"observed","evidence":["rpc:upgrade-fixture"],"gaps":[],"generated_at":"2026-12-15T08:36:24+00:00"}');
INSERT INTO "event" VALUES(7,'2026-12-15T08:36:24+00:00','ui','pr_fb501a755c96',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'project.created','user',NULL,'{"door":"ui","goal":"Survive the update","name":"Upgrade project"}','{"confidence":"observed","evidence":["pr_fb501a755c96"],"gaps":[],"generated_at":"2026-12-15T08:36:24+00:00"}');
CREATE TABLE idempotency_key (
    op_id         TEXT PRIMARY KEY,
    caller        TEXT NOT NULL,
    request_hash  TEXT NOT NULL,                   -- same op_id + different hash is a conflict
    state         TEXT NOT NULL,                   -- started|done|failed
    result        TEXT,
    error         TEXT,
    created_at    TEXT NOT NULL,
    completed_at  TEXT
);
INSERT INTO "idempotency_key" VALUES('0dd321896937b05079f7b31299d42dee','user','91c4a025880940cb745077a51f31b27b31eb2ca44dc01683a485a7bd6fcf64f6','done','{"status":null,"task_id":"t_old1"}',NULL,'2026-12-15T08:36:24+00:00','2026-12-15T08:36:24+00:00');
CREATE TABLE node_task_binding (
    workflow_id     TEXT NOT NULL,
    node_id         TEXT NOT NULL,
    kanban_task_id  TEXT NOT NULL,
    board           TEXT,
    op_id           TEXT NOT NULL,
    bound_at        TEXT NOT NULL,
    PRIMARY KEY (workflow_id, node_id)
);
INSERT INTO "node_task_binding" VALUES('wf_329b8fc00bc8','draft','t_old1','default','0dd321896937b05079f7b31299d42dee','2026-12-15T08:36:24+00:00');
CREATE TABLE node_task_intent (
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
INSERT INTO "node_task_intent" VALUES('0dd321896937b05079f7b31299d42dee','wf_329b8fc00bc8','draft','Draft the notes','hermes-orchestrator:wf_329b8fc00bc8:draft:a8b578921f33','bound','t_old1','2026-12-15T08:36:24+00:00','2026-12-15T08:36:24+00:00');
CREATE TABLE policy (
    workflow_id   TEXT PRIMARY KEY,                -- 'global' is the default row
    mode          TEXT NOT NULL,                   -- manual|assisted|autonomous|unattended
    limits        TEXT NOT NULL DEFAULT '{}',      -- hard limits JSON (ARCHITECTURE.md § 10)
    unattended    INTEGER NOT NULL DEFAULT 0,      -- 1 only with an accepted cron advisor job
    updated_at    TEXT NOT NULL,
    updated_by    TEXT NOT NULL
);
CREATE TABLE policy_decision (
    id           INTEGER PRIMARY KEY,
    workflow_id  TEXT NOT NULL,
    action       TEXT NOT NULL,
    mode         TEXT NOT NULL,
    allowed      INTEGER NOT NULL,
    reason       TEXT NOT NULL,
    context      TEXT NOT NULL DEFAULT '{}',
    decided_at   TEXT NOT NULL
);
INSERT INTO "policy_decision" VALUES(1,'wf_329b8fc00bc8','edit_workflow_definition','manual',1,'manual may edit a workflow definition locally','{"context":{"created_workflow":true,"door":"ui","key":"upgrade-plan","mode_source":"default","source_ref":"rpc:upgrade-fixture"},"limits_breached":[],"requires":[]}','2026-12-15T08:36:24+00:00');
INSERT INTO "policy_decision" VALUES(2,'wf_329b8fc00bc8','edit_workflow_definition','manual',1,'manual may edit a workflow definition locally','{"context":{"created_workflow":false,"door":"ui","key":"upgrade-plan","mode_source":"default","source_ref":"rpc:upgrade-fixture"},"limits_breached":[],"requires":[]}','2026-12-15T08:36:24+00:00');
INSERT INTO "policy_decision" VALUES(3,'wf_329b8fc00bc8','apply_revision','manual',1,'Manual applies only after an explicit confirmation','{"context":{"board":"default","door":"ui","mode":"manual","mode_source":"default","nodes":["draft"],"source_ref":"rpc:upgrade-fixture"},"limits_breached":[],"requires":["explicit_user_confirmation"]}','2026-12-15T08:36:24+00:00');
INSERT INTO "policy_decision" VALUES(4,'wf_329b8fc00bc8','assign_agent','manual',1,'Manual: the user picks the agent','{"context":{"assignee_source":"chosen in this call","board":"default","door":"ui","mode_source":"default","node_id":"draft","source_ref":"rpc:upgrade-fixture"},"limits_breached":[],"requires":["user_choice"]}','2026-12-15T08:36:24+00:00');
INSERT INTO "policy_decision" VALUES(5,'wf_329b8fc00bc8','pause_resume','manual',1,'the user paused or resumed our control plane after reading what that does and does not change on the board','{"context":{"door":"ui","from_status":"running","mode_source":"default","source_ref":"rpc:upgrade-fixture"},"limits_breached":[],"requires":["user_understands_board_keeps_running"]}','2026-12-15T08:36:24+00:00');
CREATE TABLE preflight (
    id          TEXT PRIMARY KEY,
    component   TEXT NOT NULL,
    capability  TEXT NOT NULL,
    status      TEXT NOT NULL,                     -- ok|degraded|missing|refused|unknown
    detail      TEXT NOT NULL,
    evidence    TEXT NOT NULL,
    fallback    TEXT,
    checked_at  TEXT NOT NULL
);
CREATE TABLE project (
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
INSERT INTO "project" VALUES('pr_fb501a755c96','Upgrade project','','Survive the update','active',NULL,'2026-12-15T08:36:24+00:00','2026-12-15T08:36:24+00:00',NULL,NULL,'manual','{}');
CREATE TABLE project_run (
    run_id      TEXT PRIMARY KEY,
    project_id  TEXT NOT NULL,
    session_id  TEXT,                         -- the Hermes session that received the brief, once known
    state       TEXT NOT NULL,                -- requested|submitted|failed
    brief_hash  TEXT NOT NULL,                -- which version of the brief was sent
    detail      TEXT NOT NULL DEFAULT '',
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
CREATE TABLE project_workflow (
    project_id  TEXT NOT NULL,
    workflow_id TEXT NOT NULL,
    linked_at   TEXT NOT NULL,
    PRIMARY KEY (project_id, workflow_id)
);
INSERT INTO "project_workflow" VALUES('pr_fb501a755c96','wf_329b8fc00bc8','2026-12-15T08:36:25+00:00');
CREATE TABLE projection (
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
CREATE TABLE schema_version (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL);
INSERT INTO "schema_version" VALUES(1,'event log + schema bookkeeping','2026-12-15T08:36:24+00:00');
INSERT INTO "schema_version" VALUES(2,'workflow revisions and bindings','2026-12-15T08:36:24+00:00');
INSERT INTO "schema_version" VALUES(3,'attempts, policy, attention, projection, preflight','2026-12-15T08:36:24+00:00');
INSERT INTO "schema_version" VALUES(4,'agent assignment choices','2026-12-15T08:36:24+00:00');
INSERT INTO "schema_version" VALUES(5,'projects','2026-12-15T08:36:24+00:00');
INSERT INTO "schema_version" VALUES(6,'settings and planning runs','2026-12-15T08:36:24+00:00');
CREATE TABLE setting (
    scope      TEXT NOT NULL,                 -- 'global' or a project_id
    key        TEXT NOT NULL,
    value      TEXT NOT NULL,                 -- JSON, validated against settings.SPEC before writing
    updated_at TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    PRIMARY KEY (scope, key)
);
CREATE TABLE workflow (
    id          TEXT PRIMARY KEY,
    key         TEXT NOT NULL,
    title       TEXT NOT NULL,
    board       TEXT,
    status      TEXT NOT NULL DEFAULT 'draft',     -- draft|validated|running|paused|blocked|completed|abandoned
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);
INSERT INTO "workflow" VALUES('wf_329b8fc00bc8','upgrade-plan','Upgrade plan','default','paused','2026-12-15T08:36:24+00:00','2026-12-15T08:36:24+00:00');
CREATE TABLE workflow_revision (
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
INSERT INTO "workflow_revision" VALUES('rev_01b22f2a3991','wf_329b8fc00bc8',1,0,'1a55d616de2e655f476297bfdd1ae4229764230350ebe0aa4f37b7443f8ea83c','{"edges":[{"condition":null,"kind":"finish_to_start","source":"draft","target":"review"},{"condition":null,"kind":"finish_to_start","source":"review","target":"end"}],"nodes":[{"assignee":"default","board":null,"id":"draft","limits":{},"max_automatic_retries":0,"metadata":{},"prompt":"Outline them.","title":"Draft the notes","type":"task"},{"assignee":"default","board":null,"id":"review","limits":{},"max_automatic_retries":0,"metadata":{},"prompt":null,"title":"Review","type":"task"},{"assignee":null,"board":null,"id":"end","limits":{},"max_automatic_retries":0,"metadata":{},"prompt":null,"title":"Done","type":"terminal"}]}','2026-12-15T08:36:24+00:00','user',NULL,NULL);
INSERT INTO "workflow_revision" VALUES('rev_c4c96904e28f','wf_329b8fc00bc8',2,1,'a8b578921f33d58da888d07ad88261a792306db5878b15e50d2fff36e0288a43','{"edges":[{"condition":null,"kind":"finish_to_start","source":"draft","target":"review"},{"condition":null,"kind":"finish_to_start","source":"review","target":"end"}],"nodes":[{"assignee":"default","board":null,"id":"draft","limits":{},"max_automatic_retries":0,"metadata":{},"prompt":"Outline them.","title":"Draft the notes","type":"task"},{"assignee":"default","board":null,"id":"review","limits":{},"max_automatic_retries":0,"metadata":{},"prompt":null,"title":"Review the draft","type":"task"},{"assignee":null,"board":null,"id":"end","limits":{},"max_automatic_retries":0,"metadata":{},"prompt":null,"title":"Done","type":"terminal"}]}','2026-12-15T08:36:24+00:00','user',NULL,NULL);
CREATE INDEX event_workflow_cursor ON event (workflow_id, id);
CREATE INDEX event_task            ON event (kanban_task_id, id);
CREATE INDEX event_type_cursor     ON event (type, id);
CREATE UNIQUE INDEX workflow_key ON workflow (key);
CREATE INDEX binding_task ON node_task_binding (kanban_task_id);
CREATE INDEX attempt_node ON attempt (workflow_id, node_id, id);
CREATE INDEX decision_workflow ON policy_decision (workflow_id, id);
CREATE UNIQUE INDEX attention_open
    ON attention (workflow_id, node_id, cause_class) WHERE state = 'open';
CREATE UNIQUE INDEX assignment_active
    ON assignment_choice (workflow_id, node_id) WHERE state = 'active';
CREATE INDEX assignment_workflow ON assignment_choice (workflow_id, node_id, id);
CREATE INDEX project_workflow_workflow ON project_workflow (workflow_id);
CREATE INDEX project_run_project ON project_run (project_id, created_at);
COMMIT;
