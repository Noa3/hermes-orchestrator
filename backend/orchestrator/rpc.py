"""Plugin RPC: the frontend's door into our Python half.

``ctx.register_rpc(name, handler)`` serves the handler as ``plugin.<plugin_id>.<name>`` with the
namespace forced by the host (``hermes_cli/plugin_rpc.py:18``), and the handler is called as
``handler(params, *, session_id, **kwargs)``. The return value must be JSON-encodable; every handler
here returns exactly what ``views`` produced, with nothing extra attached.

These three methods are read-only. When step 7 adds mutations they get their own handlers so that the
audit path (idempotency key + policy decision) is visible in the code, not buried in a generic "exec".
"""

from __future__ import annotations

from typing import Any, Callable

from . import views
from .version import RPC_EVENTS, RPC_PREFLIGHT, RPC_STATUS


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


RPC_METHODS: tuple[tuple[str, Callable[..., dict[str, Any]], str], ...] = (
    (RPC_STATUS, status_handler, "Workflows, mode, event totals and a fresh read of bound Kanban tasks"),
    (RPC_EVENTS, events_handler, "One page of the append-only event log from a cursor"),
    (RPC_PREFLIGHT, preflight_handler, "Capability probe: what this build can actually see, with evidence"),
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
