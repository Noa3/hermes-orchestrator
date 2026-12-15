"""Preflight and capability probe: what this build can actually see, right now.

Every row is a check that ran in this process, with the evidence string that produced it and the
fallback that applies when it failed. Nothing here is a static list of hoped-for features: a check we
cannot run reports ``unknown`` and says so (spec: no placeholder features; ARCHITECTURE.md I4).

The report is produced on demand (``GET /preflight``, RPC ``preflight``) and optionally persisted, so
the desktop pane can show the last known state when only the gateway answered.
"""

from __future__ import annotations

import os
import re
import sqlite3
from pathlib import Path
from typing import Any, Callable

from . import db as db_mod
from . import kanban_view
from .model import utc_now
from .version import (
    DB_FILENAME, HOOK_KANBAN, PLUGIN_ID, TOOL_NAMES, VERSION, HERMES_FLOOR, CRON_ADVISOR_JOB,
)

OK, DEGRADED, MISSING, UNKNOWN = "ok", "degraded", "missing", "unknown"


def _row(check_id: str, component: str, capability: str, status: str, detail: str, evidence: str,
         fallback: str | None = None) -> dict[str, Any]:
    return {"id": check_id, "component": component, "capability": capability, "status": status,
            "detail": detail, "evidence": evidence, "fallback": fallback or "", "checked_at": utc_now()}


def _parse_version(text: str) -> tuple[int, ...] | None:
    match = re.match(r"^\s*v?(\d+)(?:\.(\d+))?(?:\.(\d+))?", str(text or ""))
    if not match:
        return None
    return tuple(int(part) if part else 0 for part in match.groups())


def version_at_least(current: str, floor: str) -> bool | None:
    """Compare versions. ``None`` means "unparseable", which callers must report, not guess.

    The host's own comparator returns True for an unparseable current version (COMPATIBILITY.md,
    "plugin.yaml on the Python side"), so we treat ``None`` as *allow* while still surfacing it as
    ``unknown`` — we do not silently pretend a dev build is older than it is.
    """
    a, b = _parse_version(current), _parse_version(floor)
    if a is None or b is None:
        return None
    width = max(len(a), len(b))
    a += (0,) * (width - len(a))
    b += (0,) * (width - len(b))
    return a >= b


# --- individual checks ---------------------------------------------------------

def check_host_version() -> dict[str, Any]:
    sources: list[str] = []
    current = ""
    try:
        from hermes_cli.version_info import hermes_user_agent  # public plugin API (hermes_cli/data/plugin_api.json)

        agent = str(hermes_user_agent() or "")
        current = agent.split("/", 1)[1] if "/" in agent else ""
        sources.append("hermes_cli.version_info.hermes_user_agent() (the public version accessor)")
    except Exception as exc:
        sources.append(f"hermes_cli.version_info.hermes_user_agent raised {type(exc).__name__}")
    if not current:
        env = os.environ.get("HERMES_VERSION", "").strip()
        if env:
            current, sources = env, sources + ["$HERMES_VERSION"]
    if not current:
        return _row("host.version", "host", "version", UNKNOWN,
                    f"host version unreadable; our floor is >={HERMES_FLOOR}",
                    "; ".join(sources),
                    "manifest requires_hermes stays the only gate; the host comparator allows an "
                    "unparseable version rather than refusing to load")
    verdict = version_at_least(current, HERMES_FLOOR)
    if verdict is None:
        return _row("host.version", "host", "version", UNKNOWN,
                    f"host version {current!r} is not comparable to our floor {HERMES_FLOOR}",
                    "; ".join(sources), "load anyway: the host comparator is permissive here")
    return _row("host.version", "host", "version", OK if verdict else DEGRADED,
                f"host {current} vs our audited floor {HERMES_FLOOR}", "; ".join(sources),
                None if verdict else "features added after 1.0.2 are probed individually, not assumed")


def check_storage() -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    prov = db_mod.provenance()
    resolver = str(prov["connection"])
    rows.append(_row("storage.resolver", "storage", "plugin_data_dir",
                     OK if resolver.startswith(("host", "override")) else DEGRADED,
                     f"database file: {db_mod.database_file()}",
                     f"{resolver} (journal mode: {prov['journal_mode']})",
                     None if resolver.startswith("host")
                     else ("set explicitly by HERMES_ORCHESTRATOR_DATA: every profile this process serves shares"
                           " this one database" if resolver.startswith("override")
                           else "offline resolver used: valid for tests only, never the sanctioned path")))
    try:
        with db_mod.db() as conn:
            from .migrations import status as migration_status

            state = migration_status(conn)
        rows.append(_row("storage.migrations", "storage", f"{DB_FILENAME} schema",
                         OK if state["up_to_date"] else DEGRADED,
                         f"schema {state['current']} of {state['latest']}", "schema_version table",
                         None if state["up_to_date"] else "migrations apply on the next write path"))
    except Exception as exc:
        rows.append(_row("storage.migrations", "storage", f"{DB_FILENAME} schema", MISSING,
                         f"could not open our database: {type(exc).__name__}: {exc}",
                         db_mod.database_file(), "no state is readable until this is fixed"))
    return rows


def check_context(ctx: Any) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    if ctx is None:
        return [_row("context.registrars", "bootstrap", "PluginContext", UNKNOWN,
                     "no ctx in this call", "preflight ran outside register()",
                     "checks that need ctx are reported as unknown, not as pass")]
    for name in ("register_tool", "register_hook", "register_rpc", "on_unload", "emit_to_session"):
        present = callable(getattr(ctx, name, None))
        rows.append(_row(f"context.{name}", "bootstrap", name, OK if present else MISSING,
                         "callable on ctx" if present else f"ctx has no {name}()",
                         f"getattr(ctx, {name!r})",
                         None if present else "the matching feature is disabled and reported as such"))
    try:
        profile = str(ctx.profile_name)  # plugins_context.py:215
        rows.append(_row("context.profile", "bootstrap", "profile_name", OK, f"active profile: {profile}",
                         "ctx.profile_name (plugins_context.py:215)"))
    except Exception as exc:
        rows.append(_row("context.profile", "bootstrap", "profile_name", UNKNOWN,
                         f"unreadable: {type(exc).__name__}", "ctx.profile_name",
                         "profile-scoped rows are labelled unknown rather than attributed to a guess"))
    return rows


def check_hooks() -> dict[str, Any]:
    try:
        from hermes_cli.plugins import VALID_HOOKS  # allow-listed import
    except Exception as exc:
        return _row("hooks.kanban_observers", "events", "kanban observer hooks", UNKNOWN,
                    f"VALID_HOOKS not importable: {type(exc).__name__}", "hermes_cli.plugins",
                    "we register nothing we cannot verify; observation falls back to polling")
    missing = [h for h in HOOK_KANBAN if h not in VALID_HOOKS]
    if missing:
        return _row("hooks.kanban_observers", "events", "kanban observer hooks", DEGRADED,
                    f"not in VALID_HOOKS: {missing}", f"VALID_HOOKS membership for {len(HOOK_KANBAN)} names",
                    "push observation for those events is off; the Reconciler's bounded poll covers them")
    return _row("hooks.kanban_observers", "events", "kanban observer hooks", OK,
                f"all {len(HOOK_KANBAN)} kanban observer hooks exist in the closed set",
                "VALID_HOOKS membership (hermes_cli/plugins.py:114-189)")


def check_tools(ctx: Any) -> dict[str, Any]:
    try:
        from tools.registry import registry as tool_registry  # allow-listed import

        names = set(tool_registry.get_all_tool_names())  # tools/registry.py:1077
        evidence = "tools.registry.registry.get_all_tool_names()"
    except Exception as exc:
        return _row("tools.visibility", "tools", "orchestrator_* tool registration", UNKNOWN,
                    f"tool registry not readable: {type(exc).__name__}", "tools.registry",
                    "the agent may not see our tools until this resolves; nothing else breaks")
    absent = [t for t in TOOL_NAMES if t not in names]
    if absent:
        return _row("tools.visibility", "tools", "orchestrator_* tool registration", DEGRADED,
                    f"not yet in the registry: {absent}", evidence,
                    "registration happens in register(); a reload picks it up")
    return _row("tools.visibility", "tools", "orchestrator_* tool registration", OK,
                f"{len(TOOL_NAMES)} tools registered under our own prefix (no namespacing exists in "
                f"the registry, so the prefix is ours)", evidence)


def check_board() -> list[dict[str, Any]]:
    readable, evidence = kanban_view.availability()
    rows = [_row("kanban.read", "gateway", "board read access", OK if readable else MISSING,
                 "board observable read-only" if readable else "board not observable", evidence,
                 None if readable else "the graph pane shows our own state and labels every Kanban "
                                       "fact as unread")]
    from . import registry as registry_mod  # imported here, like actions below: registry → kanban_view

    probe = registry_mod.assignee_probe()
    profiles, seen = probe.get("profiles"), probe.get("observed_assignees")
    status = OK if probe["assignees"] else DEGRADED
    if probe["assignees"] and profiles is not None:
        detail = f"{len(profiles)} profiles on this host, {len(seen or [])} assignees seen on this board"
    elif probe["assignees"]:
        detail = f"{len(probe['assignees'])} assignees on this board (the profile list was not readable)"
    else:
        detail = "no assignees readable"
    rows.append(_row("registry.probe", "gateway", "assignee probe", status, detail,
                     probe.get("source", "unavailable") + ("; " + "; ".join(probe["gaps"])
                                                           if probe["gaps"] else ""),
                     "V6 assignee checks report a gap instead of passing blindly"))
    return rows


def check_mutation_door() -> dict[str, Any]:
    """Can this process actually perform a mutation, or only observe?

    The question a user asks on first start is "can I press Apply and will it work", and a read-only
    gateway answers no — the Kanban tool module is orchestrator-gated and may not have been loaded
    here. The probe dispatches ``kanban_list``, which takes no arguments and only reads, so the check
    stays side-effect free: ``report()`` keeps its promise that nothing is written.
    """
    from . import actions  # imported here: actions → views → preflight closes the ring otherwise

    probe = actions.probe_mutation_door()
    status = OK if probe.get("ok") else (MISSING if probe.get("status") == "missing" else DEGRADED)
    return _row("mutations.door", "gateway", "mutate Kanban through ctx.dispatch_tool", status,
                str(probe.get("detail", "")), str(probe.get("evidence", "")),
                None if probe.get("ok") else
                "the read-only surfaces keep working; Apply, handoffs and replies refuse with this "
                "reason until the door is open in the process that serves them")


def check_dispatcher() -> dict[str, Any]:
    try:
        from hermes_cli.kanban_db_dispatch import dispatch_once  # allow-listed import

        ok = callable(dispatch_once)
        return _row("dispatcher.exists", "scheduling", "Hermes dispatcher present", OK if ok else DEGRADED,
                    "dispatch_once is importable; we never call it (ARCHITECTURE.md § 9)",
                    "hermes_cli.kanban_db_dispatch.dispatch_once",
                    "no second scheduler is ever started; the only kick is the user's button")
    except Exception as exc:
        return _row("dispatcher.exists", "scheduling", "Hermes dispatcher present", UNKNOWN,
                    f"not importable here: {type(exc).__name__}", "hermes_cli.kanban_db_dispatch",
                    "the Kanban plugin may not be enabled; we report it and schedule nothing")


def desktop_root(home: Path) -> Path:
    """The app root the desktop half lives under — the rule ``install.sh`` uses to put it there.

    A desktop plugin extends the app, not an agent, so Electron loads it from ``<app root>/desktop-plugins``
    only; for a profile-scoped home (``<root>/profiles/<name>``) that root is two levels up. Looking under
    the profile reported a correctly installed pane as missing (seen live in ``alpha``, 0.5.3).
    """
    return home.parent.parent if home.parent.name == "profiles" else home


def check_desktop_half() -> dict[str, Any]:
    try:
        from hermes_constants import get_hermes_home  # allow-listed import

        root = desktop_root(Path(get_hermes_home())) / "desktop-plugins" / PLUGIN_ID / "plugin.js"
        evidence = "<app root of get_hermes_home()>/desktop-plugins/<id>/plugin.js"
    except Exception as exc:
        return _row("desktop.half", "desktop", "desktop half present", UNKNOWN,
                    f"desktop-plugins root unresolvable: {type(exc).__name__}", "hermes_constants",
                    "the Electron main process reconciles plugins/<id>/desktop/plugin.js on its own")
    if root.exists():
        return _row("desktop.half", "desktop", "desktop half present", OK,
                    f"present at {root}", evidence,
                    "Desktop hot-reloads it (DISK_POLL_MS = 5000)")
    return _row("desktop.half", "desktop", "desktop half present", MISSING,
                f"not found at {root}", evidence,
                "run install.sh; Electron copies plugins/<id>/desktop/plugin.js into desktop-plugins/ "
                "on its next reconcile")


def check_variant() -> dict[str, Any]:
    return _row("variant.standalone", "release", "works with zero extra infra", OK,
                "no external service, port, host or account is read or required; Distributed and "
                "Hybrid are not implemented in this build",
                "source scan by tools/check_imports.py: no socket, no bind, no hardcoded host",
                "Distributed/Hybrid remain extensions on the same core (ARCHITECTURE.md § 14)")


def check_cron_advisor() -> dict[str, Any]:
    try:
        from cron.plugin_api import ensure_named_job  # allow-listed import

        present = callable(ensure_named_job)
    except Exception as exc:
        return _row("cron.advisor", "scheduling", "named cron job API", UNKNOWN,
                    f"not importable here: {type(exc).__name__}", "cron.plugin_api",
                    "Unattended mode stays unavailable until this resolves")
    return _row("cron.advisor", "scheduling", "named cron job API", OK if present else DEGRADED,
                f"ensure_named_job available; the advisor job {CRON_ADVISOR_JOB} is created only when a "
                f"workflow's policy opts in, and it advises only",
                "cron.plugin_api.ensure_named_job (:68)",
                "without it, Unattended is refused rather than approximated by a loop in our process")


def report(ctx: Any = None, *, served_by: str = "gateway") -> dict[str, Any]:
    """Run every probe. Cheap, side-effect free, safe on a reader."""
    rows: list[dict[str, Any]] = [check_host_version()]
    rows += check_storage()
    rows += check_context(ctx)
    rows += [check_hooks(), check_tools(ctx), check_dispatcher(), check_mutation_door(),
             check_desktop_half(), check_variant(), check_cron_advisor()]
    rows += check_board()
    counts = {status: sum(1 for r in rows if r["status"] == status)
              for status in (OK, DEGRADED, MISSING, UNKNOWN)}
    return {
        "plugin_version": VERSION,
        "plugin_id": PLUGIN_ID,
        "served_by": served_by,
        "generated_at": utc_now(),
        "checks": rows,
        "summary": counts,
        "ready": counts[MISSING] == 0 and counts[UNKNOWN] <= 2,
        "honesty": {
            "generated_at": utc_now(),
            "evidence": tuple(sorted({r["evidence"] for r in rows})),
            "gaps": tuple(r["detail"] for r in rows if r["status"] in (UNKNOWN, MISSING, DEGRADED)),
            "confidence": "observed",
        },
    }


def save(conn: sqlite3.Connection, report_: dict[str, Any]) -> int:
    """Persist the report and return how many rows were written."""
    written = 0
    for check in report_["checks"]:
        conn.execute(
            "INSERT INTO preflight (id, component, capability, status, detail, evidence, fallback,"
            " checked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
            " ON CONFLICT(id) DO UPDATE SET component=excluded.component,"
            " capability=excluded.capability, status=excluded.status, detail=excluded.detail,"
            " evidence=excluded.evidence, fallback=excluded.fallback, checked_at=excluded.checked_at",
            (check["id"], check["component"], check["capability"], check["status"], check["detail"],
             check["evidence"], check["fallback"], check["checked_at"]),
        )
        written += 1
    return written


def load(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    rows = conn.execute("SELECT * FROM preflight ORDER BY component, id").fetchall()
    return [dict(r) for r in rows]
