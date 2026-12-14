"""Shared test scaffolding: import the backend package the way the host would, into a scratch home.

The tests never touch a real Hermes install. ``HERMES_ORCHESTRATOR_DATA`` is the documented offline
fallback in ``orchestrator/paths.py``, so pointing it at a temporary directory is the supported way to
run this package with no host present.
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
BACKEND = REPO / "backend"
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

SCRATCH = Path(tempfile.mkdtemp(prefix="hro-tests-"))
os.environ["HERMES_ORCHESTRATOR_DATA"] = str(SCRATCH)
os.environ["HERMES_HOME"] = str(SCRATCH / "home")
# Exercise the offline path even inside Hermes' own venv. Otherwise plugin_storage
# overrides each fixture's directory and all tests share a real profile database.
for host_module in ("plugins.plugin_storage", "hermes_cli", "cron.plugin_api"):
    sys.modules[host_module] = None

from orchestrator import (  # noqa: E402,F401  (re-exported for the test modules)
    actions, api, db, events, hooks, idempotency, kanban_view, migrations, model, paths, policy,
    advisor, preflight, reconcile, registry, rpc, store, tools, validate, version,
    views,
)


def fresh_connection():
    """Migrate a private database file and hand back an open connection."""
    conn = db.connect(create=True)
    migrations.apply_migrations(conn)
    return conn


def graph(nodes, edges=()):
    """Build a graph from ``(id, type, title)`` triples plus ``(src, dst)`` edge pairs."""
    return model.Graph(nodes=tuple(model.Node(id=n, type=t, title=ti) for n, t, ti in nodes),
                       edges=tuple(model.Edge(source=s, target=d) for s, d in edges))


def two_node_plan():
    """The smallest plan the validator accepts: one task, one terminal."""
    return graph((("n1", "task", "Do the thing"), ("end", "terminal", "Done")), (("n1", "end"),))
