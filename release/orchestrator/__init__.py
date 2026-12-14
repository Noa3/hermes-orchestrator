"""The orchestrator's own package: pure Python, no web framework at import time.

Layout and why it is shaped this way (ARCHITECTURE.md § 5):

``version``      single source of truth for identity — everything else is generated from it
``paths`` / ``db``   storage through the host's resolver, never a guessed directory
``migrations``   forward-only schema, one transaction per step
``model``        graphs, nodes, events: data with no I/O
``validate``     the graph rules V1–V13, including the estimate nobody else can compute
``policy``       the autonomy table; the only place "may we?" is answered
``store``        workflow/revision/policy persistence with optimistic revision checks
``idempotency``  replay-or-conflict for every mutating operation
``events``       append-only log with cursor paging and redaction
``kanban_view``  read-only window onto Kanban (mode=ro, column allow-list)
``hooks``        the eight Kanban observer hooks → event lines
``tools``        three agent-facing read tools under our own prefix
``rpc``          the frontend's door into this process
``api``          the HTTP surface as data, wired to FastAPI only when asked
``views``        the read models those three doors share
``preflight``    what this build can actually see, with evidence

Nothing in here imports FastAPI, React, or a private Kanban module at import time, and nothing binds a
socket: Standalone works with zero extra infrastructure.
"""

from __future__ import annotations

from .version import PLUGIN_ID, VERSION

__all__ = ["PLUGIN_ID", "VERSION"]
