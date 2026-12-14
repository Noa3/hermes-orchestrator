"""Backend API for the dashboard surface — the module the host imports and mounts.

Contract (verified, ``hermes_cli/web_server_dashboard.py``):

* the manifest's ``api`` field names this file, validated by ``_safe_plugin_api_relpath`` (:526);
* it is imported as standalone code — ``import_user_code(path, "hermes_dashboard_plugin_<name>")``
  (:1467) — so it is **not** part of our Python package and relative imports do not work here;
* whatever it finds on the module attribute ``router`` is included at
  ``/api/plugins/<name>`` with the host's own auth dependencies (:1478).

So this file does exactly two things: load the shared ``orchestrator`` package from its real location
next to us, and hand out the router that package already describes. No logic lives here — the read
models are the same ones the agent tools and the plugin RPC serve, so the pane can never disagree with
the CLI.

If the schema cannot be prepared at import, ``/health`` still reports it truthfully, and if our own
package cannot be imported at all we export no router — the host logs one line and skips our routes,
which is truer than answering requests with fabricated health.
"""

from __future__ import annotations

import importlib
import importlib.util
import logging
import sys
from pathlib import Path

LOG = logging.getLogger("hermes.orchestrator.api")

PLUGIN_DIR = Path(__file__).resolve().parent.parent
PACKAGE_NAME = "hermes_orchestrator_shared"
SCHEMA_ERRORS: list[str] = []


def _load_package():
    """Import ``<plugin>/orchestrator`` as a package, whatever name the host gave this module."""
    if PACKAGE_NAME in sys.modules:
        return sys.modules[PACKAGE_NAME]
    root = PLUGIN_DIR / "orchestrator"
    spec = importlib.util.spec_from_file_location(PACKAGE_NAME, root / "__init__.py",
                                                 submodule_search_locations=[str(root)])
    if spec is None or spec.loader is None:
        raise ImportError(f"cannot build a module spec for {root / '__init__.py'}")
    module = importlib.util.module_from_spec(spec)
    sys.modules[PACKAGE_NAME] = module
    spec.loader.exec_module(module)
    return module


try:
    _pkg = _load_package()
    _db = importlib.import_module(f"{PACKAGE_NAME}.db")
    _api = importlib.import_module(f"{PACKAGE_NAME}.api")
    _migrations = importlib.import_module(f"{PACKAGE_NAME}.migrations")
except Exception as exc:  # the router must still exist so /health can say what broke
    SCHEMA_ERRORS.append(f"package import failed: {type(exc).__name__}: {exc}")
    LOG.warning("orchestrator dashboard api: %s", SCHEMA_ERRORS[-1])
    _pkg = _db = _api = _migrations = None  # type: ignore[assignment]

if _db is not None:
    try:
        # Forward-only and idempotent: safe whether or not the gateway process already migrated.
        _conn = _db.connect(create=True)
        try:
            _migrations.apply_migrations(_conn)
        finally:
            _conn.close()
    except Exception as exc:
        SCHEMA_ERRORS.append(f"schema not ready: {type(exc).__name__}: {exc}")
        LOG.warning("orchestrator dashboard api: %s", SCHEMA_ERRORS[-1])


def health() -> dict:
    """Local health, merged into the package's /health by the route below."""
    return {"schema_errors": list(SCHEMA_ERRORS), "plugin_dir": str(PLUGIN_DIR),
            "package": PACKAGE_NAME if _pkg is not None else None}


if _api is not None:
    # The one thing only this process can say: whether *its* view of the schema came up.
    router = _api.build_router(health_extra=health)
else:  # pragma: no cover - only when our own package is unreadable
    # The host logs "Plugin <name> api file has no 'router' attribute" and skips our routes; that is
    # a truer outcome than serving a router that answers with fabricated health.
    router = None
