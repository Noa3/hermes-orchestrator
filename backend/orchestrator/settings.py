"""Orchestrator settings: a declared spec, global defaults and per-project overrides.

Why a declared spec rather than a free key/value store: these settings decide what "describe it and it
gets built" may do without another click — the autonomy a new project starts with, and whether planning
starts as soon as a project exists. A typo must not become a setting nobody reads, and a truthy string must
not switch a boolean on, so every write is checked against ``SPEC`` on the server and anything undeclared is
refused.

Self-repair is deliberately not a setting of its own. It *is* the autonomy mode, which the policy enforces
on every recovery action (Manual: a person confirms; Assisted: repair and report; Autonomous: repair within
the retry budget). A separate switch could only reword the planner's prompt, and a prompt instruction is not
an enforced limit.

Only a person changes them: the ``ui`` door with a literal ``true`` (the same rule as the autonomy door).
An agent can read them, because a planner has to know the limits it plans inside, but has no door to
write them — there is deliberately no agent tool for this module.

Resolution is ``project override -> global value -> declared default``, and every effective value is
returned with the ``source`` it came from, so the pane can say *why* a project behaves the way it does.
"""

from __future__ import annotations

import json
import re
import sqlite3
from dataclasses import dataclass
from typing import Any

from . import db as db_mod
from . import events as events_mod
from . import model
from . import store as store_mod
from .version import PLUGIN_ID, VERSION

GLOBAL = "global"


@dataclass(frozen=True)
class Spec:
    key: str
    kind: str                     # 'choice' | 'bool' | 'text' | 'agents' (a list of Hermes bot names)
    default: Any
    choices: tuple[str, ...] = ()
    max_len: int = 0
    summary: str = ""


SPEC: dict[str, Spec] = {spec.key: spec for spec in (
    Spec("default_autonomy", "choice", "manual", choices=("manual", "assisted", "autonomous"),
         summary="Autonomy a newly planned workflow starts with. Manual: the plan is drawn, starting the "
                 "tasks needs your click. Assisted/Autonomous: tasks may start within the policy limits. "
                 "Unattended is not offered for new work, because it may not edit a plan at all."),
    Spec("auto_plan_on_create", "bool", False,
         summary="Start the planning agent as soon as a project with a description is created. Off by "
                 "default, because it starts a Hermes agent session on your configured model."),
    Spec("allowed_agents", "agents", [], max_len=64,
         summary="The Hermes bots the orchestrator may give work to. Empty: every bot Hermes has. Enforced on "
                 "the server wherever work gets an assignee — a stored plan, an agent choice, each new card."),
    Spec("agent_roles", "roles", "", max_len=2000,
         summary="What each bot is for, one 'bot: role' per line (e.g. 'vela: review lane'). The planner reads "
                 "it and assigns work by it; a bot without a line is still usable."),
    Spec("quiet_hours", "hours", "",
         summary="A daily window (HH:MM-HH:MM, local time of the desktop; overnight like 22:00-07:00 is fine) in "
                 "which the pane sends no desktop notifications. What comes up meanwhile is announced once, when "
                 "the window ends. Empty: no quiet hours. Needs Attention itself is unaffected."),
    Spec("planner_instructions", "text", "", max_len=2000,
         summary="Extra guidance appended to every planning brief (conventions, tools to prefer, what to "
                 "avoid). Plain text; it is data for the planner, never an override of the safety rules."),
)}


#: A quiet-hours window, 24-hour clock: start-end, the end may be earlier (overnight).
QUIET_WINDOW = re.compile(r"(?:[01]\d|2[0-3]):[0-5]\d-(?:[01]\d|2[0-3]):[0-5]\d")

#: Hermes' profile name rule (hermes_cli/profiles.py): what a bot name can be.
AGENT_NAME = re.compile(r"[a-z0-9][a-z0-9_-]{0,63}")


def _validate(spec: Spec, value: Any) -> str | None:
    """Return the refusal reason, or None when ``value`` is acceptable for ``spec``."""
    if spec.kind == "bool":
        if type(value) is not bool:
            return f"{spec.key} takes true or false, not {type(value).__name__} {value!r}"
    elif spec.kind == "choice":
        if value not in spec.choices:
            return f"{spec.key} must be one of: {', '.join(spec.choices)}"
    elif spec.kind == "agents":
        if not isinstance(value, list) or not all(isinstance(v, str) for v in value):
            return f"{spec.key} takes a list of bot names"
        if len(value) > spec.max_len:
            return f"{spec.key} is limited to {spec.max_len} bots (got {len(value)})"
        bad = [v for v in value if not AGENT_NAME.fullmatch(v)]
        if bad:
            return f"{spec.key}: {bad[0]!r} is not a Hermes bot name (lower case, digits, - and _)"
        if len(set(value)) != len(value):
            return f"{spec.key} names a bot twice"
    elif spec.kind == "hours":
        if not isinstance(value, str):
            return f"{spec.key} takes a window like 22:00-07:00, or empty text for none"
        if value and not QUIET_WINDOW.fullmatch(value):
            return f"{spec.key}: write HH:MM-HH:MM in 24-hour time, e.g. 22:00-07:00 (got {value[:40]!r})"
        if value and value[:5] == value[6:]:
            return f"{spec.key}: start and end are the same time, which is no window"
    elif spec.kind == "roles":
        if not isinstance(value, str):
            return f"{spec.key} takes text: one 'bot: role' per line"
        if len(value) > spec.max_len:
            return f"{spec.key} is limited to {spec.max_len} characters (got {len(value)})"
        seen: set[str] = set()
        for number, line in enumerate(value.splitlines(), start=1):
            if not line.strip():
                continue
            name, sep, role = line.partition(":")
            name, role = name.strip(), role.strip()
            if not sep or not role:
                return f"{spec.key} line {number}: write 'bot: role' (got {line.strip()[:60]!r})"
            if not AGENT_NAME.fullmatch(name):
                return f"{spec.key} line {number}: {name!r} is not a Hermes bot name (lower case, digits, - and _)"
            if name in seen:
                return f"{spec.key} names {name!r} twice"
            seen.add(name)
    elif spec.kind == "text":
        if not isinstance(value, str):
            return f"{spec.key} takes text"
        if len(value) > spec.max_len:
            return f"{spec.key} is limited to {spec.max_len} characters (got {len(value)})"
    return None


def _stored(conn: sqlite3.Connection, scope: str) -> dict[str, Any]:
    rows = conn.execute("SELECT key, value FROM setting WHERE scope = ?", (scope,)).fetchall()
    out: dict[str, Any] = {}
    for row in rows:
        try:
            out[str(row["key"])] = json.loads(row["value"])
        except (TypeError, ValueError):
            continue  # an unreadable row falls back to the next source rather than breaking the read
    return out


def effective(conn: sqlite3.Connection, project_id: str | None = None) -> dict[str, dict[str, Any]]:
    """``{key: {value, source}}`` for every declared key. Unknown stored keys are ignored."""
    global_values = _stored(conn, GLOBAL)
    project_values = _stored(conn, project_id) if project_id else {}
    out: dict[str, dict[str, Any]] = {}
    for key, spec in SPEC.items():
        if key in project_values and _validate(spec, project_values[key]) is None:
            out[key] = {"value": project_values[key], "source": "project"}
        elif key in global_values and _validate(spec, global_values[key]) is None:
            out[key] = {"value": global_values[key], "source": "global"}
        else:
            default = list(spec.default) if isinstance(spec.default, list) else spec.default
            out[key] = {"value": default, "source": "default"}
    return out


def value(conn: sqlite3.Connection, key: str, project_id: str | None = None) -> Any:
    return effective(conn, project_id)[key]["value"]


def roles(text: str) -> list[tuple[str, str]]:
    """``agent_roles`` as (bot, role) pairs, in the order written; a line that is not 'bot: role' is skipped."""
    out: list[tuple[str, str]] = []
    for line in str(text or "").splitlines():
        name, sep, role = line.partition(":")
        if sep and AGENT_NAME.fullmatch(name.strip()) and role.strip():
            out.append((name.strip(), role.strip()))
    return out


def allowed_agents(conn: sqlite3.Connection, *, workflow_id: str | None = None,
                   project_id: str | None = None) -> list[str]:
    """The bots work may go to for this plan or project; ``[]`` means every bot Hermes has. A plan answers for
    the project it belongs to (the first, when linked to several), else the global list."""
    if not project_id and workflow_id:
        row = conn.execute("SELECT project_id FROM project_workflow WHERE workflow_id = ? ORDER BY linked_at LIMIT 1",
                           (workflow_id,)).fetchone()
        project_id = str(row[0]) if row else None
    return list(value(conn, "allowed_agents", project_id))


def read(*, project_id: str | None = None) -> dict[str, Any]:
    """The pane's read: every setting with its value, source, kind, choices and one-line summary."""
    conn = db_mod.connect()
    try:
        gaps: list[str] = []
        if project_id and store_mod.get_project(conn, project_id) is None:
            gaps.append(f"no project {project_id!r}; showing the global values")
            project_id = None
        values = effective(conn, project_id)
    finally:
        conn.close()
    rows = [{"key": key, "kind": spec.kind, "value": values[key]["value"],
             "source": values[key]["source"], "default": spec.default, "choices": list(spec.choices),
             "max_len": spec.max_len, "summary": spec.summary} for key, spec in SPEC.items()]
    return {
        "ok": True,
        "plugin_version": VERSION,
        "project_id": project_id,
        "settings": rows,
        "honesty": model.Honesty.build(evidence=("our own setting table, validated against SPEC",),
                                       gaps=tuple(gaps), confidence="observed").to_dict(),
    }


def write(*, origin: Any, key: str, value: Any = None, project_id: str | None = None,
          reset: bool = False) -> dict[str, Any]:
    """Store (or reset) one setting. Refuses without a person's confirmation, an unknown key, an invalid
    value, or a project that does not exist. Audited as ``settings.changed`` with before and after."""
    def refuse(reason: str) -> dict[str, Any]:
        return {"ok": False, "action": "settings.set", "plugin_id": PLUGIN_ID, "plugin_version": VERSION,
                "door": origin.door, "reason": reason, "error": reason, "gaps": [], "effect": {}}

    if not origin.confirmed:
        return refuse("changing a setting needs a ticked acknowledgement (confirmed must be true)")
    spec = SPEC.get(key)
    if spec is None:
        return refuse(f"unknown setting {key!r}; known: {', '.join(SPEC)}")
    if not reset:
        problem = _validate(spec, value)
        if problem:
            return refuse(problem)

    def run(conn: sqlite3.Connection) -> dict[str, Any]:
        scope = GLOBAL
        if project_id:
            if store_mod.get_project(conn, project_id) is None:
                return {"missing": True}
            scope = project_id
        before = effective(conn, project_id)[key]
        if reset:
            conn.execute("DELETE FROM setting WHERE scope = ? AND key = ?", (scope, key))
        else:
            conn.execute(
                "INSERT INTO setting (scope, key, value, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)"
                " ON CONFLICT (scope, key) DO UPDATE SET value = excluded.value,"
                " updated_at = excluded.updated_at, updated_by = excluded.updated_by",
                (scope, key, json.dumps(value), model.utc_now(), origin.actor))
        after = effective(conn, project_id)[key]
        events_mod.append_event(conn, source=origin.event_source, type="settings.changed",
                                source_ref=scope, actor=origin.actor,
                                payload={"key": key, "scope": scope, "before": before, "after": after,
                                         "reset": reset, "door": origin.door})
        return {"missing": False, "before": before, "after": after, "scope": scope}

    done: Any = db_mod.with_write(run)
    if done["missing"]:
        return refuse(f"no project {project_id!r} in this plugin's database")
    verb = "reset to its fallback" if reset else "set"
    return {"ok": True, "action": "settings.set", "plugin_id": PLUGIN_ID, "plugin_version": VERSION,
            "door": origin.door, "gaps": [],
            "reason": f"{key} {verb} for {done['scope']}: {done['before']['value']!r} -> "
                      f"{done['after']['value']!r} (now from {done['after']['source']})",
            "effect": {"key": key, "scope": done["scope"], "before": done["before"],
                       "after": done["after"]}}
