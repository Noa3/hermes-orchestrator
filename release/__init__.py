"""Hermes Visual Orchestrator — plugin entry point.

The host imports this directory as a package (``hermes_cli/plugins_loader.py:719``
``_load_directory_module``) and calls ``register(ctx)`` (``:730``). Everything we contribute goes through
that one function and through the ``ctx`` registrars only — no monkey-patching, no import of private
Kanban internals, no thread or process of our own (ARCHITECTURE.md § 9).

Two deliberate behaviours:

* A database we cannot migrate raises. The plugin then shows as failed in ``hermes plugins list`` with
  the reason, which is truer than loading half a plugin and pretending to work.
* A registrar that refuses one component does not stop the others; the shortfall is recorded in
  ``REGISTRATION`` and surfaced by the capability probe, so nothing is silently missing.
"""

from __future__ import annotations

import logging
from typing import Any

try:  # normal package import (the loader imports us as a package)
    from .orchestrator import actions as _actions
    from .orchestrator import chat_gate as _chat_gate
    from .orchestrator import db as _db
    from .orchestrator import events as _events
    from .orchestrator import hooks as _hooks
    from .orchestrator import migrations as _migrations
    from .orchestrator import rpc as _rpc
    from .orchestrator import tools as _tools
    from .orchestrator import version as _version
except ImportError:  # pragma: no cover - loaded as a loose module by an older loader
    import importlib as _importlib
    import importlib.util as _ilu
    import sys as _sys
    from pathlib import Path as _Path

    _PKG = "hermes_orchestrator_loose"

    def _load_package():
        """Build the sibling ``orchestrator`` package as a real package so its relative imports work."""
        if _PKG in _sys.modules:
            return _sys.modules[_PKG]
        root = _Path(__file__).resolve().parent / "orchestrator"
        spec = _ilu.spec_from_file_location(_PKG, root / "__init__.py",
                                            submodule_search_locations=[str(root)])
        module = _ilu.module_from_spec(spec)
        _sys.modules[_PKG] = module
        spec.loader.exec_module(module)  # type: ignore[union-attr]
        return module

    _load_package()
    _migrations = _importlib.import_module(f"{_PKG}.migrations")
    _db = _importlib.import_module(f"{_PKG}.db")
    _hooks = _importlib.import_module(f"{_PKG}.hooks")
    _tools = _importlib.import_module(f"{_PKG}.tools")
    _rpc = _importlib.import_module(f"{_PKG}.rpc")
    _version = _importlib.import_module(f"{_PKG}.version")
    _events = _importlib.import_module(f"{_PKG}.events")
    _actions = _importlib.import_module(f"{_PKG}.actions")
    _chat_gate = _importlib.import_module(f"{_PKG}.chat_gate")

LOG = logging.getLogger("hermes.orchestrator")

#: What actually got registered in this process. Read by the capability probe and the CLI.
REGISTRATION: dict[str, Any] = {"plugin_id": _version.PLUGIN_ID, "version": _version.VERSION,
                                "stages": {}, "errors": []}


def _apply_schema() -> None:
    """Migrate on load. One connection, one transaction per migration (§ 15)."""
    conn = _db.connect(create=True)
    try:
        applied = _migrations.apply_migrations(conn)
        REGISTRATION["stages"]["migrations"] = {"applied": applied, "latest": _migrations.LATEST_VERSION}
    finally:
        conn.close()


def register(ctx) -> None:  # noqa: D401 - the host's entry point
    """Register observers, tools and RPC. Called once per process by the plugin loader."""
    REGISTRATION["profile"] = getattr(ctx, "profile_name", None)
    _apply_schema()

    stages = REGISTRATION["stages"]

    # The one seam through which any write leaves this plugin. Bound before the registrars run, so a
    # handler reached in the same breath as registration already has its door; cleared on unload, so a
    # reload can never dispatch through a stale ctx (ARCHITECTURE.md § 3). Without it every verb still
    # answers — with a refusal naming the missing handle — which is why a missing dispatch_tool is a
    # reported state and not a load failure: the read half of the plugin is genuinely usable.
    dispatch = getattr(ctx, "dispatch_tool", None)
    _actions.set_handles(dispatch=dispatch if callable(dispatch) else None)
    stages["mutation_door"] = dict(_actions.handle_status())
    if not stages["mutation_door"]["dispatch_bound"]:
        REGISTRATION["errors"].append("mutations: ctx has no dispatch_tool()")

    # chat_gate: an ordinary chat's write waits for Hermes' own approval (pre_tool_call -> approve).
    for key, module in (("hooks", _hooks), ("chat_gate", _chat_gate), ("tools", _tools), ("rpc", _rpc)):
        try:
            stages[key] = module.register_all(ctx)
        except Exception as exc:  # a partial load is reported, never hidden
            stages[key] = {"registered": [], "error": f"{type(exc).__name__}: {exc}"}
            REGISTRATION["errors"].append(f"{key}: {type(exc).__name__}: {exc}")

    try:
        handle = ctx.on_unload(_on_unload)
        stages["unload"] = {"registered": handle is not None}
    except Exception as exc:
        stages["unload"] = {"registered": False, "error": str(exc)}

    # Best-effort breadcrumb that this process loaded the plugin; observation, not state.
    try:
        def _write(conn):
            return _events.append_event(
                conn, source="plugin", type="plugin.loaded", source_ref=_version.PLUGIN_ID,
                actor="hermes", payload={"registration": _compact(stages)},
            )

        _db.with_write(_write)
    except Exception as exc:
        REGISTRATION["errors"].append(f"load event: {type(exc).__name__}: {exc}")

    LOG.info("orchestrator %s loaded: %s", _version.VERSION, _summary(stages))


def _on_unload() -> None:
    """Unload hook. Closes the write door, appends one line; never raises (the host is tearing down)."""
    _actions.clear_handles()
    try:
        def _write(conn):
            return _events.append_event(conn, source="plugin", type="plugin.unloaded",
                                       source_ref=_version.PLUGIN_ID, actor="hermes", payload={})

        _db.with_write(_write)
    except Exception:
        return None


def _reported(result: Any) -> tuple[int, list[Any]]:
    """How many things a stage registered, and which — whatever shape it reported.

    Registrars return `{"registered": [...]}`, but a stage like the schema migration returns a plain
    bool. Summarising must never be the reason a load fails, so every shape is accepted here.
    """
    if not isinstance(result, dict):
        return 0, []
    registered = result.get("registered", [])
    if isinstance(registered, bool) or isinstance(registered, int):
        return int(registered), []
    if not isinstance(registered, (list, tuple)):
        return 0, []
    names = [r if isinstance(r, str) else (r.get("method") or r.get("wire")) for r in registered]
    return len(registered), names


def _compact(stages: dict[str, Any]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for name, result in stages.items():
        count, names = _reported(result)
        if isinstance(result, dict) and "registered" in result:
            out[name] = {"count": count, "names": names,
                         "skipped": result.get("skipped", [])}
        else:
            out[name] = result
    return out


def _summary(stages: dict[str, Any]) -> str:
    return ", ".join(f"{name}={_reported(result)[0]}" for name, result in stages.items()) \
        or "nothing registered"
