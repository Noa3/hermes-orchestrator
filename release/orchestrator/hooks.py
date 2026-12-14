"""Observer hooks: Hermes reports what happened, we append one line to our log.

The hook names and their keyword arguments are taken from the verified contract in
``hermes_cli/plugins.py:170-200`` (see COMPATIBILITY.md). Nothing is invented: a hook name that is not
in the host's closed ``VALID_HOOKS`` set is not registered, and the gap is reported instead.

Three rules make this safe to run inside someone else's critical path:

* **Never raise.** A hook runs inside the dispatcher (``on_kanban_worker_spawned`` fires *under* the
  dispatch lock, ``on_kanban_dispatch_tick`` strictly after it is released). An exception here would
  surface in Kanban's logs, not ours, so ``_observe`` swallows everything and records nothing.
* **Stay short.** One small transaction per hook, no reads of Kanban's own tables from inside the hook
  (that would take a second database lock while we hold the dispatcher's attention).
* **Keep privacy out.** ``workspace_path`` is deliberately *not* in the allow-list below: the host
  flags it as privacy-bearing (project layout, usernames) on ``on_kanban_worker_spawned``, and we do
  not launder it into our event log.
"""

from __future__ import annotations

from typing import Any, Callable

from . import db as db_mod
from . import events as events_mod
from .version import HOOK_KANBAN

#: hook name -> our event type. Event vocabulary is ours (§ 6); the hook names are the host's.
HOOK_EVENT_TYPE: dict[str, str] = {
    "kanban_task_claimed": "kanban.task.claimed",
    "kanban_task_completed": "kanban.task.completed",
    "kanban_task_blocked": "kanban.task.blocked",
    "on_kanban_worker_spawned": "kanban.worker.spawned",
    "on_kanban_worker_exited": "kanban.worker.exited",
    "on_kanban_worker_stale_claim": "kanban.worker.stale_claim",
    "on_kanban_task_updated": "kanban.task.updated",
    "on_kanban_dispatch_tick": "kanban.dispatch.tick",
}

_COMMON = ("task_id", "board", "assignee", "run_id", "profile_name")

#: Exact kwargs per hook, from the contract. Anything not listed is dropped before it reaches the log.
ALLOWED_KWARGS: dict[str, tuple[str, ...]] = {
    "kanban_task_claimed": _COMMON,
    "kanban_task_completed": _COMMON + ("summary",),
    "kanban_task_blocked": _COMMON + ("reason",),
    # workspace_path dropped on purpose (privacy).
    "on_kanban_worker_spawned": _COMMON + ("worker_pid",),
    "on_kanban_worker_exited": _COMMON + ("worker_pid", "exit_kind", "exit_code", "outcome",
                                          "retry_status"),
    "on_kanban_worker_stale_claim": _COMMON + ("worker_pid", "heartbeat_stale", "retry_status"),
    "on_kanban_task_updated": _COMMON + ("changed_fields",),
    # `result` is a DispatchResult object; events.redact keeps its field names only, not its content.
    "on_kanban_dispatch_tick": ("board", "profile_name", "dry_run", "outcome", "result"),
}

DROPPED_KWARGS: dict[str, tuple[str, ...]] = {"on_kanban_worker_spawned": ("workspace_path",)}


def valid_hooks() -> tuple[frozenset[str], str]:
    """The host's closed hook set, or an empty set plus the reason it could not be read."""
    try:
        from hermes_cli.plugins import VALID_HOOKS  # allow-listed import

        return frozenset(VALID_HOOKS), "hermes_cli.plugins.VALID_HOOKS"
    except Exception as exc:
        return frozenset(), f"hermes_cli.plugins not importable ({type(exc).__name__})"


def _binding_for(conn, task_id: str | None) -> tuple[str | None, str | None]:
    """Map a Kanban task back to our workflow/node through our own binding table."""
    if not task_id:
        return None, None
    try:
        row = conn.execute(
            "SELECT workflow_id, node_id FROM node_task_binding WHERE kanban_task_id = ?",
            (task_id,)).fetchone()
    except Exception:
        return None, None
    return (row["workflow_id"], row["node_id"]) if row else (None, None)


def _observe(hook_name: str, kwargs: dict[str, Any]) -> int:
    """Append the event. Runs in one short write transaction (ARCHITECTURE.md § 15)."""
    keep = {key: value for key, value in kwargs.items()
            if key in ALLOWED_KWARGS.get(hook_name, ())}
    task_id = keep.get("task_id")

    def work(conn):
        workflow_id, node_id = _binding_for(conn, task_id)
        return events_mod.append_event(
            conn,
            source="hook",
            type=HOOK_EVENT_TYPE[hook_name],
            source_ref=hook_name,
            payload=keep,
            workflow_id=workflow_id,
            node_id=node_id,
            kanban_task_id=task_id if task_id else None,
            board=keep.get("board"),
            profile=keep.get("profile_name"),
            run_id=keep.get("run_id"),
            actor="hermes",
            reason=keep.get("reason") or None,
        )

    return int(db_mod.with_write(work) or 0)


def make_handler(hook_name: str) -> Callable[..., None]:
    """The callable handed to ``ctx.register_hook``. Returns None; hooks' returns are ignored."""

    def handler(**kwargs: Any) -> None:
        try:
            _observe(hook_name, dict(kwargs))
        except Exception:
            # Observation is best-effort: a failed append must never break a dispatch (I7).
            return None

    handler.__name__ = f"observe_{hook_name}"
    return handler


def register_all(ctx) -> dict[str, Any]:
    """Register every observer hook the host actually supports. Reports what it skipped and why."""
    hooks, evidence = valid_hooks()
    registered: list[str] = []
    skipped: list[dict[str, str]] = []
    for name in HOOK_KANBAN:
        if hooks and name not in hooks:
            skipped.append({"hook": name, "reason": f"not in VALID_HOOKS ({evidence})"})
            continue
        if not callable(getattr(ctx, "register_hook", None)):
            skipped.append({"hook": name, "reason": "ctx has no register_hook()"})
            continue
        try:
            ctx.register_hook(name, make_handler(name))
            registered.append(name)
        except TypeError as exc:
            # An unexpected signature means our reading of the contract is wrong; say so loudly-ish.
            skipped.append({"hook": name, "reason": f"register_hook rejected it: {exc}"})
        except Exception as exc:
            skipped.append({"hook": name, "reason": f"{type(exc).__name__}: {exc}"})
    return {"registered": registered, "skipped": skipped, "evidence": evidence,
            "note": "observation only: these hooks never decide or mutate Kanban state (I2)"}
