"""Plugin RPC: the frontend's door into our Python half, read and write.

``ctx.register_rpc(name, handler)`` serves the handler as ``plugin.<plugin_id>.<name>`` with the
namespace forced by the host (``hermes_cli/plugin_rpc.py:18``), and the handler is called as
``handler(params, *, session_id, **kwargs)``. The return value must be JSON-encodable; every handler
here returns exactly what ``views`` or ``actions`` produced, with nothing extra attached.

The three read methods are followed by the verbs the desktop can actually press today — create the
plan's tasks, hand work over, answer a Needs Attention item, and pause or resume — and by the two that
**create a workflow** (`define_workflow`, `import_board`), which exist as doors now and get their pane
buttons with the pane's DOM tests (`TESTING.md` category 12). A method with no button is a door waiting
for a handle; a button with no method would be the lie. They are separate handlers
rather than one generic "exec" so the audit path — idempotency key, policy decision, effect read-back —
is visible in the code and each verb's parameters stay honest about what they mean. This door is the
only one where ``confirmed`` can be true, because a click here followed a button that stated its effect
(ARCHITECTURE.md § 10); the same verb through an agent tool cannot produce that evidence.
"""

from __future__ import annotations

from typing import Any, Callable

from . import actions as actions_mod
from . import advisor as advisor_mod
from . import db as db_mod
from . import events as events_mod
from . import migrations as migrations_mod
from . import policy as policy_mod
from . import store as store_mod
from . import templates as templates_mod
from . import transfer as transfer_mod
from . import views
from .actions import Origin
from .version import (RPC_ADVISOR, RPC_ADVISOR_JOB, RPC_ADVISOR_RUN, RPC_ASSIGN_AGENT,
                      RPC_ATTENTION_REPLY,
                      RPC_CREATE_TASKS, RPC_DEFINE_WORKFLOW, RPC_EVENTS, RPC_HANDOFF,
                      RPC_IMPORT_BOARD, RPC_PAUSE, RPC_POLICY_SET, RPC_PREFLIGHT, RPC_PROJECT_ARCHIVE,
                      RPC_PROJECT_CREATE, RPC_PROJECT_DELETE, RPC_PROJECT_LINK, RPC_PROJECT_PLAN_RECORD,
                      RPC_PROJECT_PLAN_START, RPC_PROJECT_RENAME,
                      RPC_PROJECT_RESTORE, RPC_PROJECT_UNLINK, RPC_PROJECT_IMPORT, RPC_PROJECT_DUPLICATE, RPC_PAUSE_ALL, RPC_TEMPLATE_SAVE, RPC_TEMPLATE_DELETE, RPC_BACKUP_NOW, RPC_RETRY_STEP,
                      RPC_READ, RPC_RECONCILE, RPC_SETTINGS_SET,
                      RPC_STATUS, RPC_VALIDATE_REVISION, RPC_WORKFLOW_COMPLETE, RPC_RECORD_VERDICT)
from . import api as api_mod
from . import planning as planning_mod
from . import settings as settings_mod


def _str(params: dict[str, Any], key: str) -> str:
    return str(params.get(key) if params.get(key) is not None else "")


def status_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                   **_kw: Any) -> dict[str, Any]:
    params = params or {}
    return views.status(str(params.get("workflow_id") or "") or None,
                        include_preflight=bool(params.get("include_preflight")))


def events_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                   **_kw: Any) -> dict[str, Any]:
    params = params or {}
    return views.events(int(params.get("after") or 0), int(params.get("limit") or 0),
                        str(params.get("workflow_id") or "") or None,
                        [str(t) for t in params["types"]] if params.get("types") else None)


def preflight_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                      **_kw: Any) -> dict[str, Any]:
    params = params or {}
    # The RPC door is the mutation-capable door, so the snapshot may be persisted here (ARCHITECTURE.md § 3).
    return views.preflight_report(persist=bool(params.get("persist", True)), served_by="rpc")


# --- the door that picks who works a node --------------------------------------

def assign_agent_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                         **_kw: Any) -> dict[str, Any]:
    """Choose which agent works one node, from the page that shows the Registry.

    This is the only door for it, and deliberately not an agent tool. In Manual mode the requirement is
    `user_choice`, which no tool door can satisfy; in Unattended the plugin refuses to let a schedule edit
    a definition at all. A registered tool that can only ever answer "denied" would be a fake door, and
    the pane has no button yet either — the harness for that is finding A5 — so today this is reached by
    the page's own code path, a script, or the console.

    The literal ``confirmed: true`` like every other write door (SECURITY.md, "What `confirmed` proves"), and
    ``expected_revision``: the revision the person was looking at, so a choice is never applied to a plan that
    moved since. What a task actually gets is decided again by `create_tasks`.
    """
    params = params or {}
    if params.get("confirmed") is not True:
        return {"ok": False, "error": "explicit confirmation required: choosing an agent needs the literal "
                                      "confirmed: true the pane's button sends"}
    expected = params.get("expected_revision")
    if expected is not None and (type(expected) is not int or expected < 1):
        return {"ok": False, "error": "expected_revision must be a positive integer (the revision you looked at)"}
    return actions_mod.assign_agent(
        origin=Origin.ui(rpc="assign_agent", actor="user",
                         confirmed=True, session_id=session_id),
        workflow_id=_str(params, "workflow_id"), node_id=_str(params, "node_id"),
        assignee=_str(params, "assignee"), reason=_str(params, "reason") or None,
        expected_revision=expected)


# --- the door that asks "is this plan valid?" ----------------------------------

def validate_revision_handler(params: dict[str, Any] | None = None, *,
                             session_id: str | None = None,
                             **_kw: Any) -> dict[str, Any]:
    """Validate a stored head revision. Read-only, so no confirmation is asked or needed.

    Same function behind the page's `GET /validate` and the agent's `orchestrator_validate_revision`; the
    difference is only that this door records the policy question it just answered, exactly as the preflight
    RPC persists a snapshot the HTTP route does not. `caller` names whose permission is being *asked about*
    — it grants nothing, and an agent cannot use it to talk itself into a user's rights, because the answer
    is a row in the policy table, not a permission we hand out.
    """
    params = params or {}
    return actions_mod.validate_workflow(
        origin=Origin.ui(rpc="validate_revision", session_id=session_id),
        workflow_id=str(params.get("workflow_id") or ""),
        caller=str(params.get("caller") or "") or None)


# --- the door that creates a workflow ------------------------------------------

def define_workflow_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                            **_kw: Any) -> dict[str, Any]:
    """Store an authored definition as a revision of a workflow we own.

    The policy row for this verb is ``edit_workflow_definition``: it writes our own rows and no Kanban
    task, so it needs no confirmation to be *stored*, and applying it (``create_tasks``) is the separate
    confirmed step. ``confirmed`` is still carried into the audit, because a click that said what it
    does is worth recording even where it is not required.
    """
    params = params or {}
    key = _str(params, "key")
    if not key:
        return {"ok": False,
                "error": "key is required — it is what makes the next call update the same workflow"}
    graph = params.get("graph")
    if not isinstance(graph, dict):
        return {"ok": False, "error": "graph must be an object with a \"nodes\" list"}
    base = params.get("base_revision")
    return actions_mod.define_workflow(
        origin=Origin.ui(rpc=RPC_DEFINE_WORKFLOW, confirmed=params.get("confirmed") is True,
                         session_id=session_id),
        key=key, graph=graph, title=_str(params, "title") or None,
        board=_str(params, "board") or None,
        base_revision=int(base) if base is not None and str(base) != "" else None,
        note=_str(params, "note") or None,
        project_id=_str(params, "project_id") or None)


def import_board_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                         **_kw: Any) -> dict[str, Any]:
    """Commit the import the pane previews: our rows only, over a ``mode=ro`` read of the board.

    This one *does* require the confirmed click, though policy would allow it without: the first import
    turns someone's existing board into "the plan", and that sentence has to have been on screen.
    """
    params = params or {}
    if params.get("confirmed") is not True:
        return {"ok": False,
                "error": "confirmed must be true: this turns the board you are looking at into a"
                         " workflow of our own, so the pane has to say so before it is pressed"}
    return actions_mod.import_board(
        origin=Origin.ui(rpc=RPC_IMPORT_BOARD, confirmed=True, session_id=session_id),
        board=_str(params, "board") or None, title=_str(params, "title") or None,
        status=_str(params, "status") or None, assignee=_str(params, "assignee") or None,
        limit=int(params.get("limit") or 200),
        add_terminal=bool(params.get("add_terminal", True)))


# --- the four verbs the desktop can press --------------------------------------

def create_tasks_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                         **_kw: Any) -> dict[str, Any]:
    params = params or {}
    workflow_id = _str(params, "workflow_id")
    if not workflow_id:
        return {"ok": False, "error": "workflow_id is required"}
    raw_ids = params.get("node_ids")
    raw_assignees = params.get("assignees")
    if "node_ids" in params and not (
        isinstance(raw_ids, list) and 0 < len(raw_ids) <= 500
        and all(isinstance(n, str) and n.strip() for n in raw_ids)
    ):
        return {"ok": False, "error": "node_ids must be a non-empty list of node IDs"}
    if "assignees" in params and not (
        isinstance(raw_assignees, dict)
        and all(isinstance(v, str) and v.strip() for v in raw_assignees.values())
    ):
        return {"ok": False, "error": "invalid assignees"}
    return actions_mod.create_tasks(
        workflow_id,
        origin=Origin.ui(rpc=RPC_CREATE_TASKS, confirmed=params.get("confirmed") is True,
                         session_id=session_id),
        node_ids=[str(n) for n in raw_ids] if isinstance(raw_ids, list) else None,
        assignees={str(k): str(v) for k, v in raw_assignees.items()}
        if isinstance(raw_assignees, dict) else None)


def handoff_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                    **_kw: Any) -> dict[str, Any]:
    params = params or {}
    workflow_id = _str(params, "workflow_id")
    if not workflow_id:
        return {"ok": False, "error": "workflow_id is required"}
    fields = {k: (_str(params, k) or None)
              for k in ("node_id", "task_id", "parent_node_id", "parent_task_id", "child_node_id",
                        "child_task_id", "body", "summary", "reviewer")}
    return actions_mod.handoff(workflow_id,
                               origin=Origin.ui(rpc=RPC_HANDOFF, confirmed=params.get("confirmed") is True,
                                                session_id=session_id),
                               kind=_str(params, "kind"), **fields)


def attention_reply_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                            **_kw: Any) -> dict[str, Any]:
    params = params or {}
    if params.get("attention_id") is None and _str(params, "workflow_id") and _str(params, "node_id"):
        # A worker's question the board shows and no item records yet (views.attention "questions", M102-13).
        if params.get("confirmed") is not True:
            return {"ok": False, "error": "explicit confirmation required"}
        return actions_mod.answer_question(
            _str(params, "workflow_id"), _str(params, "node_id"),
            origin=Origin.ui(rpc=RPC_ATTENTION_REPLY, confirmed=True, session_id=session_id),
            text=_str(params, "text"))
    try:
        attention_id = int(params.get("attention_id"))
    except (TypeError, ValueError):
        return {"ok": False, "error": "attention_id (or workflow_id and node_id of a worker's question) is required"}
    if params.get("confirmed") is not True or type(params.get("resolve", True)) is not bool:
        return {"ok": False, "error": "explicit confirmation and boolean resolve required"}
    return actions_mod.reply_attention(
        attention_id,
        origin=Origin.ui(rpc=RPC_ATTENTION_REPLY, confirmed=True, session_id=session_id),
        text=_str(params, "text"), resolve=bool(params.get("resolve", True)))


def pause_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                  **_kw: Any) -> dict[str, Any]:
    params = params or {}
    workflow_id = _str(params, "workflow_id")
    if not workflow_id:
        return {"ok": False, "error": "workflow_id is required"}
    if type(params.get("paused")) is not bool:
        return {"ok": False, "error": "paused (true or false) is required — the verb is never implied"}
    # ``confirmed`` here means the person read that pausing stops *our* next step and not the host's
    # dispatch of tasks that are already ready. PAUSE_SCOPE is the sentence the button shows.
    return actions_mod.set_pause(
        workflow_id,
        origin=Origin.ui(rpc=RPC_PAUSE, confirmed=params.get("confirmed") is True,
                         session_id=session_id),
        paused=bool(params["paused"]), reason=_str(params, "reason"))


def policy_set_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                       ) -> dict[str, Any]:
    """Change a workflow's autonomy mode and limits — a person's decision, never an agent's.

    The mode governs every other verb, so it cannot be gated by itself (``policy._decide``,
    ACTION_SET_POLICY: only the ``ui`` door, with a person's confirmation). A truthy string is not an
    acknowledgement: the same rule every other door learned in commit ``cb23527``.
    """
    params = params or {}
    workflow_id = _str(params, "workflow_id")
    if not workflow_id:
        return {"ok": False, "error": "workflow_id is required"}
    mode = _str(params, "mode")
    if mode not in policy_mod.MODES:
        return {"ok": False, "error": f"mode must be one of: {', '.join(policy_mod.MODES)}"}
    if params.get("confirmed") is not True:
        return {"ok": False,
                "error": "confirmed must be true: raising autonomy changes what this plugin may do "
                         "without asking again, so the pane has to say so before it is pressed"}
    limits = params.get("limits")
    if limits is not None and not isinstance(limits, dict):
        return {"ok": False, "error": "limits must be an object of limit names to values"}
    return actions_mod.set_policy(
        origin=Origin.ui(rpc=RPC_POLICY_SET, confirmed=True, session_id=session_id),
        workflow_id=workflow_id, mode=mode, limits=limits)


def _project_ack_error(action: str) -> dict[str, Any]:
    return {"ok": False,
            "error": f"confirmed must be true: {action} writes this plugin's own rows, so the pane has "
                     f"to say what it does before it is pressed"}


def project_create_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                           ) -> dict[str, Any]:
    """Open a project. A name is required; nothing else is."""
    params = params or {}
    name = _str(params, "name")
    if not name.strip():
        return {"ok": False, "error": "name is required"}
    if params.get("confirmed") is not True:
        return _project_ack_error("creating a project")
    return actions_mod.create_project(
        origin=Origin.ui(rpc=RPC_PROJECT_CREATE, confirmed=True, session_id=session_id),
        name=name, goal=_str(params, "goal") or None,
        description=_str(params, "description") or None,
        repo_path=_str(params, "repo_path") or None)


def project_rename_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                           ) -> dict[str, Any]:
    params = params or {}
    project_id = _str(params, "project_id")
    if not project_id:
        return {"ok": False, "error": "project_id is required"}
    name = _str(params, "name")
    if not name.strip():
        return {"ok": False, "error": "name is required"}
    if params.get("confirmed") is not True:
        return _project_ack_error("renaming a project")
    return actions_mod.rename_project(
        origin=Origin.ui(rpc=RPC_PROJECT_RENAME, confirmed=True, session_id=session_id),
        project_id=project_id, name=name)


def retry_step_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None) -> dict[str, Any]:
    """Try a parked step again (needs a confirmed click): kanban_unblock on its card, counted as a recovery."""
    params = params or {}
    workflow_id, node_id = _str(params, "workflow_id"), _str(params, "node_id")
    if not workflow_id or not node_id:
        return {"ok": False, "error": "workflow_id and node_id are required"}
    return actions_mod.retry_step(workflow_id, node_id=node_id, origin=Origin.ui(
        rpc=RPC_RETRY_STEP, confirmed=params.get("confirmed") is True, session_id=session_id))


def backup_now_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None) -> dict[str, Any]:
    """Copy the plugin database into its backups folder now (needs a confirmed click; audited)."""
    params = params or {}
    if params.get("confirmed") is not True:
        return {"ok": False, "action": "backup.now", "error": "a backup needs a person's confirmation (confirmed must be true)",
                "reason": "a backup needs a person's confirmation (confirmed must be true)"}
    out = migrations_mod.backup_now()
    if not out.get("ok"):
        return {"ok": False, "action": "backup.now", "error": str(out.get("error")), "reason": str(out.get("error"))}
    origin = Origin.ui(rpc=RPC_BACKUP_NOW, confirmed=True, session_id=session_id)
    db_mod.with_write(lambda conn: events_mod.append_event(
        conn, source=origin.event_source, source_ref=origin.source_ref, type="backup.created", actor=origin.actor,
        reason=f"backed up the database to {out['folder']}/{out['file']}", payload={"file": out["file"], "bytes": out["bytes"]}))
    return {"ok": True, "action": "backup.now", "reason": f"copied the database to {out['folder']}/{out['file']} "
            f"({out['bytes']} bytes); the newest {migrations_mod.MANUAL_BACKUPS_KEPT} copies are kept",
            "effect": {"file": out["file"], "bytes": out["bytes"], "folder": out["folder"]}}


def template_save_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                          ) -> dict[str, Any]:
    """Save a plan's head graph as a template file (needs a confirmed click)."""
    params = params or {}
    return templates_mod.save_template(
        origin=Origin.ui(rpc=RPC_TEMPLATE_SAVE, confirmed=params.get("confirmed") is True, session_id=session_id),
        name=_str(params, "name"), description=_str(params, "description"),
        workflow_id=_str(params, "workflow_id") or None,
        graph=params.get("graph") if isinstance(params.get("graph"), dict) else None)


def template_delete_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                            ) -> dict[str, Any]:
    """Delete one of your own templates (needs a confirmed click; built-in ones stay)."""
    params = params or {}
    return templates_mod.delete_template(
        origin=Origin.ui(rpc=RPC_TEMPLATE_DELETE, confirmed=params.get("confirmed") is True, session_id=session_id),
        template_id=_str(params, "template_id"))


def pause_all_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                      ) -> dict[str, Any]:
    """The emergency stop: pause every open plan (paused: true) or resume what it paused (paused: false)."""
    params = params or {}
    if not isinstance(params.get("paused"), bool):
        return {"ok": False, "error": "paused must be true (stop every open plan) or false (resume what it stopped)"}
    return actions_mod.pause_all(
        origin=Origin.ui(rpc=RPC_PAUSE_ALL, confirmed=params.get("confirmed") is True, session_id=session_id),
        paused=params["paused"])


def project_import_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                           ) -> dict[str, Any]:
    """A new project from an export document the pane read from a file the person picked."""
    params = params or {}
    if not isinstance(params.get("document"), dict):
        return {"ok": False, "error": "document is required: the export, as a JSON object"}
    if params.get("confirmed") is not True:
        return _project_ack_error("importing a project")
    return transfer_mod.import_project(
        origin=Origin.ui(rpc=RPC_PROJECT_IMPORT, confirmed=True, session_id=session_id),
        document=params["document"], name=_str(params, "name").strip() or None)


def project_duplicate_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                              ) -> dict[str, Any]:
    """A copy of a project and its plans, as an import of its own export."""
    params = params or {}
    project_id = _str(params, "project_id")
    if not project_id:
        return {"ok": False, "error": "project_id is required"}
    if params.get("confirmed") is not True:
        return _project_ack_error("duplicating a project")
    return transfer_mod.duplicate_project(
        origin=Origin.ui(rpc=RPC_PROJECT_DUPLICATE, confirmed=True, session_id=session_id),
        project_id=project_id, name=_str(params, "name").strip() or None)


def project_archive_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                            ) -> dict[str, Any]:
    """Archive: the preferred verb. It hides the project and deletes nothing."""
    params = params or {}
    project_id = _str(params, "project_id")
    if not project_id:
        return {"ok": False, "error": "project_id is required"}
    if params.get("confirmed") is not True:
        return _project_ack_error("archiving a project")
    return actions_mod.archive_project(
        origin=Origin.ui(rpc=RPC_PROJECT_ARCHIVE, confirmed=True, session_id=session_id),
        project_id=project_id, reason=_str(params, "reason") or None)


def project_restore_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                            ) -> dict[str, Any]:
    params = params or {}
    project_id = _str(params, "project_id")
    if not project_id:
        return {"ok": False, "error": "project_id is required"}
    if params.get("confirmed") is not True:
        return _project_ack_error("restoring a project")
    return actions_mod.restore_project(
        origin=Origin.ui(rpc=RPC_PROJECT_RESTORE, confirmed=True, session_id=session_id),
        project_id=project_id)


def project_delete_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                           ) -> dict[str, Any]:
    """Delete, with two locks: a confirm and the literal word ``delete``."""
    params = params or {}
    project_id = _str(params, "project_id")
    if not project_id:
        return {"ok": False, "error": "project_id is required"}
    if params.get("confirmed") is not True:
        return _project_ack_error("deleting a project")
    intent = _str(params, "intent")
    if intent != "delete":
        return {"ok": False,
                "error": "intent must be the literal string \"delete\": this removes the project's rows, "
                         "so the confirm alone is not enough — the pane has to say which verb it is"}
    return actions_mod.delete_project(
        origin=Origin.ui(rpc=RPC_PROJECT_DELETE, confirmed=True, session_id=session_id),
        project_id=project_id, intent=intent)


def project_link_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                         ) -> dict[str, Any]:
    """Put a plan into a project. A project you cannot put anything into is a drawer with no shelf."""
    params = params or {}
    project_id = _str(params, "project_id")
    workflow_id = _str(params, "workflow_id")
    if not project_id:
        return {"ok": False, "error": "project_id is required"}
    if not workflow_id:
        return {"ok": False, "error": "workflow_id is required"}
    if params.get("confirmed") is not True:
        return _project_ack_error("linking a plan to a project")
    return actions_mod.project_link(
        origin=Origin.ui(rpc=RPC_PROJECT_LINK, confirmed=True, session_id=session_id),
        project_id=project_id, workflow_id=workflow_id)


def project_unlink_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                           ) -> dict[str, Any]:
    """Take a plan out of a project. The plan survives; only the link goes."""
    params = params or {}
    project_id = _str(params, "project_id")
    workflow_id = _str(params, "workflow_id")
    if not project_id:
        return {"ok": False, "error": "project_id is required"}
    if not workflow_id:
        return {"ok": False, "error": "workflow_id is required"}
    if params.get("confirmed") is not True:
        return _project_ack_error("unlinking a plan from a project")
    return actions_mod.project_unlink(
        origin=Origin.ui(rpc=RPC_PROJECT_UNLINK, confirmed=True, session_id=session_id),
        project_id=project_id, workflow_id=workflow_id)


def complete_workflow_handler(params: dict[str, Any] | None = None, *,
                              session_id: str | None = None) -> dict[str, Any]:
    """Mark a workflow finished, reporting the bound cards that still look unfinished."""
    params = params or {}
    workflow_id = _str(params, "workflow_id")
    if not workflow_id:
        return {"ok": False, "error": "workflow_id is required"}
    if params.get("confirmed") is not True:
        return _project_ack_error("completing a workflow")
    return actions_mod.complete_workflow(
        origin=Origin.ui(rpc=RPC_WORKFLOW_COMPLETE, confirmed=True, session_id=session_id),
        workflow_id=workflow_id, reason=_str(params, "reason") or None)


def record_verdict_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                           **_kw: Any) -> dict[str, Any]:
    """A person's verdict on the end result: ``accepted``, or ``changes_needed`` with a note (1.0.0 R9, A17).
    The literal ``confirmed: true`` like every write; there is no agent tool for it."""
    params = params or {}
    workflow_id = _str(params, "workflow_id")
    if not workflow_id:
        return {"ok": False, "action": RPC_RECORD_VERDICT, "reason": "workflow_id is required", "error": "workflow_id is required"}
    if params.get("confirmed") is not True:
        return {"ok": False, "action": RPC_RECORD_VERDICT, "error": "explicit confirmation required",
                "reason": "explicit confirmation required: a verdict is a person's statement, sent with the literal "
                          "confirmed: true the page's button sends"}
    return actions_mod.record_verdict(origin=Origin.ui(rpc=RPC_RECORD_VERDICT, confirmed=True, session_id=session_id),
                                      workflow_id=workflow_id, verdict=_str(params, "verdict"),
                                      note=_str(params, "note") or None)


def settings_set_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                         ) -> dict[str, Any]:
    """Change (or reset) one orchestrator setting — a person's decision, validated against SPEC."""
    params = params or {}
    key = _str(params, "key")
    if not key:
        return {"ok": False, "error": "key is required"}
    if params.get("confirmed") is not True:
        return {"ok": False,
                "error": "confirmed must be true: settings decide what the orchestrator may do without "
                         "asking again, so the pane has to say so before it is pressed"}
    reset = params.get("reset", False)
    if type(reset) is not bool:
        return {"ok": False, "error": "reset must be true or false"}
    if not reset and "value" not in params:
        return {"ok": False, "error": "value is required unless reset is true"}
    return settings_mod.write(
        origin=Origin.ui(rpc=RPC_SETTINGS_SET, confirmed=True, session_id=session_id),
        key=key, value=params.get("value"), project_id=_str(params, "project_id") or None, reset=reset)


def project_plan_start_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                               ) -> dict[str, Any]:
    """Record a planning run and return the brief the pane sends to a new Hermes agent session."""
    params = params or {}
    project_id = _str(params, "project_id")
    if not project_id:
        return {"ok": False, "error": "project_id is required"}
    if params.get("confirmed") is not True:
        return {"ok": False,
                "error": "confirmed must be true: this starts a Hermes agent session on the person's model,"
                         " which may cost tokens, so the pane has to say so before it is pressed"}
    return planning_mod.start(
        origin=Origin.ui(rpc=RPC_PROJECT_PLAN_START, confirmed=True, session_id=session_id),
        project_id=project_id)


def project_plan_record_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None
                                ) -> dict[str, Any]:
    """Record which session received a planning brief, or why sending it failed."""
    params = params or {}
    run_id = _str(params, "run_id")
    if not run_id:
        return {"ok": False, "error": "run_id is required"}
    if params.get("confirmed") is not True:
        return {"ok": False, "error": "confirmed must be true: this records the outcome of a confirmed click"}
    return planning_mod.record(
        origin=Origin.ui(rpc=RPC_PROJECT_PLAN_RECORD, confirmed=True, session_id=session_id),
        run_id=run_id, state=_str(params, "state"), session_id=_str(params, "session_id") or None,
        detail=_str(params, "detail") or None)


def reconcile_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                      **_kw: Any) -> dict[str, Any]:
    """Drift between the head revision and the board, read-only (§ 11)."""
    params = params or {}
    return views.drift(workflow_id=_str(params, "workflow_id") or None,
                       board=_str(params, "board") or None)


def advisor_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                    **_kw: Any) -> dict[str, Any]:
    """The advisor's own read model: last sweep, open items, spent budget, cron truth (§ 12)."""
    params = params or {}
    return views.advisor(workflow_id=_str(params, "workflow_id") or None,
                         limit=int(params.get("limit") or 60))


def advisor_run_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                        **_kw: Any) -> dict[str, Any]:
    """Run one sweep now, because a person pressed the button — not because we felt like it (§ 9).

    The sweep opens Needs Attention items in our own log and — only where a plan allows automatic retries —
    tries a stopped step again (``kanban_unblock``, ``advisor.auto_recover``); it never creates, edits or
    reassigns a task. So the click has to be confirmed: the pane states that effect before the button is enabled.
    The answer has the shape of every other write (``advisor.sweep_answer``).
    """
    params = params or {}
    if params.get("confirmed") is not True:
        return {"ok": False, "action": RPC_ADVISOR_RUN,
                "reason": "confirmed is required: a check reads the boards again, opens Needs Attention items in "
                          "our own log, and may try a stopped step again where its plan allows it",
                "error": "confirmed is required"}
    try:
        return advisor_mod.sweep_answer(
            advisor_mod.sweep_now(workflow_id=_str(params, "workflow_id") or None, trigger="ui"),
            action=RPC_ADVISOR_RUN)
    except Exception as exc:
        return {"ok": False, "action": RPC_ADVISOR_RUN, "reason": f"the check failed: {type(exc).__name__}: {exc}",
                "error": f"{type(exc).__name__}: {exc}"}


def advisor_job_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                        **_kw: Any) -> dict[str, Any]:
    """Describe, or enable, the one named advisor job (§ 9: the user's clock, not ours).

    ``describe`` is free. ``enable`` asks the host's ``cron.plugin_api.ensure_named_job`` for the one
    job, and the answer — including the refusal and its reason — is written to ``policy_decision``.
    The mode we check against is the stored global policy, never a value the caller supplies.
    """
    params = params or {}
    action = _str(params, "action") or "describe"
    if action == "describe":
        return {"ok": True, "job": advisor_mod.describe_job(), "door": advisor_mod.probe_cron_door(),
                "note": "nothing is installed by asking; enabling is a separate confirmed call"}
    if action != "enable":
        return {"ok": False, "error": "action is describe or enable — there is no disable verb here"}
    try:
        def run(tx):
            mode = str(store_mod.get_policy(tx, "global").get("mode") or policy_mod.MANUAL)
            return advisor_mod.enable_job(tx, confirmed=params.get("confirmed") is True, mode=mode,
                                          door=policy_mod.DOOR_UI)
        out = db_mod.with_write(run)
    except Exception as exc:
        return {"ok": False, "action": RPC_ADVISOR_JOB, "reason": f"{type(exc).__name__}: {exc}",
                "error": f"{type(exc).__name__}: {exc}"}
    # The shape every write answers in, so the pane shows the host's answer — including a refusal — as it is.
    name = advisor_mod.ADVISOR_JOB_NAME
    reason = (f"the scheduled job {name} exists in Hermes" + (" (created now)" if out.get("created") else " (it already existed)")
              if out.get("ok") else str(out.get("error") or out.get("reason")
                                        or (out.get("decision") or {}).get("reason") or "refused"))
    return {**out, "action": RPC_ADVISOR_JOB, "reason": reason}



def read_handler(params: dict[str, Any] | None = None, *, session_id: str | None = None,
                 **_kw: Any) -> dict[str, Any]:
    """Any GET read of ``api.ROUTES``, answered by the same handler the REST route uses: ``{"path":
    "/workflows/wf_1?x=y"}`` → ``{"ok", "status", "body"}``. It exists because ``host.requestProfile`` — the only
    door that reaches the chosen orchestrator profile from a chat of another bot — carries JSON-RPC, not REST.
    Reads only: nothing outside the GET table resolves."""
    target = str((params or {}).get("path") or "")
    resolved = api_mod.resolve_get(target)
    if resolved is None:
        bad = not target.startswith("/") or target.startswith("//") or ".." in target or "://" in target
        return {"ok": False, "status": 400 if bad else 404,
                "error": "not a read of this plugin" if bad else f"no read at {target.split('?')[0]!r}"}
    route, path_params, query = resolved
    try:
        status, body = route["handler"](query, path_params)
    except Exception as exc:
        return {"ok": False, "status": 500, "error": f"{type(exc).__name__}: {exc}"}
    return {"ok": 200 <= int(status) < 300, "status": int(status), "body": body}

RPC_METHODS: tuple[tuple[str, Callable[..., dict[str, Any]], str], ...] = (
    (RPC_STATUS, status_handler, "Workflows, mode, event totals and a fresh read of bound Kanban tasks"),
    (RPC_EVENTS, events_handler, "One page of the append-only event log from a cursor"),
    (RPC_READ, read_handler,
     "Any read of this plugin's GET surface (`/status`, `/workflows/{id}`, …) through JSON-RPC, so a pane"
     " can reach the chosen orchestrator profile from another bot's chat; reads only"),
    (RPC_PREFLIGHT, preflight_handler, "Capability probe: what this build can actually see, with evidence"),
    (RPC_VALIDATE_REVISION, validate_revision_handler,
     "Validator report V1-V13 for a stored revision, plus whether the mode in force would let it be"
     " applied — a read that stores nothing but audits the question it answers"),
    (RPC_DEFINE_WORKFLOW, define_workflow_handler,
     "Store a workflow definition as a new revision (creates the workflow the first time); no Kanban"
     " task is created here"),
    (RPC_ASSIGN_AGENT, assign_agent_handler,
     "Choose the agent for one node: our row only, refused for a node already bound to a task because"
     " Hermes has no re-assign tool, and honoured by create_tasks as this person's pick"),
    (RPC_IMPORT_BOARD, import_board_handler,
     "Import the board you are looking at as a workflow (needs a confirmed click; reads tasks with"
     " mode=ro and writes only our own rows)"),
    (RPC_CREATE_TASKS, create_tasks_handler,
     "Create this plan's unbound task nodes on the board as their own tasks (needs a confirmed click)"),
    (RPC_HANDOFF, handoff_handler,
     "comment / link / review / unblock against tasks bound to this workflow, never anyone else's"),
    (RPC_ATTENTION_REPLY, attention_reply_handler,
     "Answer a Needs Attention item by commenting on the exact task that raised it"),
    (RPC_PAUSE, pause_handler,
     "Pause or resume the orchestrator's own next step; ready Kanban tasks keep being dispatched"),
    (RPC_POLICY_SET, policy_set_handler,
     "Change a workflow's autonomy mode and limits (needs a confirmed click; audited with the mode it"
     " came from, and unreachable for an agent or the scheduled advisor)"),
    (RPC_PROJECT_CREATE, project_create_handler,
     "Open a project — this plugin's own row; it touches no board, no file and no profile"),
    (RPC_PROJECT_RENAME, project_rename_handler,
     "Rename a project (needs a confirmed click; writes our row and an event)"),
    (RPC_RETRY_STEP, retry_step_handler,
     "Try a parked step again: kanban_unblock on its card (confirmed click; counted as a recovery)"),
    (RPC_BACKUP_NOW, backup_now_handler,
     "Copy the plugin database into its backups folder now (needs a confirmed click; the newest five are kept)"),
    (RPC_TEMPLATE_SAVE, template_save_handler,
     "Save a plan's graph as a template file (needs a confirmed click; the graph passes the Validator)"),
    (RPC_TEMPLATE_DELETE, template_delete_handler,
     "Delete one of your own templates (needs a confirmed click; built-in templates cannot be deleted)"),
    (RPC_PAUSE_ALL, pause_all_handler,
     "Emergency stop: pause every open plan at once, or resume exactly the plans it paused (needs a confirmed "
     "click; writes our rows only; running workers finish their turn)"),
    (RPC_PROJECT_IMPORT, project_import_handler,
     "Import a project from an export (needs a confirmed click; checks every graph before writing anything; "
     "plans start as drafts in Manual, unbound)"),
    (RPC_PROJECT_DUPLICATE, project_duplicate_handler,
     "Duplicate a project with its plans (needs a confirmed click; the copy starts as drafts in Manual, unbound)"),
    (RPC_PROJECT_ARCHIVE, project_archive_handler,
     "Archive a project so it leaves the list without anything being deleted"),
    (RPC_PROJECT_RESTORE, project_restore_handler,
     "Bring an archived project back into the list"),
    (RPC_PROJECT_DELETE, project_delete_handler,
     "Delete a project and its links only (needs a confirmed click AND intent=\"delete\"); the"
     " workflows survive and are reported back as kept_workflows"),
    (RPC_PROJECT_LINK, project_link_handler,
     "Put a plan into a project; both sides must exist and the link is idempotent"),
    (RPC_PROJECT_UNLINK, project_unlink_handler,
     "Take a plan out of a project; the plan itself is untouched and the answer says so"),
    (RPC_WORKFLOW_COMPLETE, complete_workflow_handler,
     "Mark a workflow completed and report the bound cards the last board read still shows unfinished"),
    (RPC_RECORD_VERDICT, record_verdict_handler,
     "Record a person's verdict on the end result: accepted, or changes needed with a note (confirmed click)"),
    (RPC_SETTINGS_SET, settings_set_handler,
     "Change or reset one orchestrator setting (confirmed click; validated against the declared spec;"
     " unreachable for an agent)"),
    (RPC_PROJECT_PLAN_START, project_plan_start_handler,
     "Record a planning run and return the brief for a new Hermes agent session (confirmed click;"
     " the session itself is opened by the pane through the host)"),
    (RPC_PROJECT_PLAN_RECORD, project_plan_record_handler,
     "Record which session received a planning brief, or why sending it failed"),
    (RPC_RECONCILE, reconcile_handler,
     "Read-only drift report: does the head revision still match the board (nothing is repaired here)"),
    (RPC_ADVISOR, advisor_handler,
     "Advisor read model: last sweep and its cost, open items by cause, spent recovery budget, "
     "and whether the host's cron door exists"),
    (RPC_ADVISOR_RUN, advisor_run_handler,
     "Run one advisor sweep now (needs a confirmed click; writes only our own rows, never Kanban)"),
    (RPC_ADVISOR_JOB, advisor_job_handler,
     "Describe or enable the single named advisor cron job — idempotent by name, the user's decision"),
)


def register_all(ctx) -> dict[str, Any]:
    """Bind every RPC method through ctx.register_rpc. Reports refusals instead of assuming success."""
    registered: list[dict[str, str]] = []
    skipped: list[dict[str, str]] = []
    if not callable(getattr(ctx, "register_rpc", None)):
        return {"registered": [], "skipped": [{"method": name, "reason": "ctx has no register_rpc()"}
                                              for name, _h, _d in RPC_METHODS],
                "wire_names": []}
    for name, handler, _description in RPC_METHODS:
        try:
            ctx.register_rpc(name, handler)
            # The namespace is the host's, not ours: bare `name`, served as plugin.<id>.<name>.
            registered.append({"method": name, "wire": f"plugin.{ctx.plugin_id}.{name}"})
        except TypeError as exc:
            skipped.append({"method": name, "reason": f"handler rejected: {exc}"})
        except Exception as exc:
            skipped.append({"method": name, "reason": f"{type(exc).__name__}: {exc}"})
    return {"registered": registered, "skipped": skipped,
            "wire_names": [r["wire"] for r in registered]}
