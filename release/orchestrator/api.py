"""The HTTP surface of the orchestrator, described as data.

Why a table and not decorators: this file is imported in two very different places. Inside the dashboard
process the host imports ``dashboard/plugin_api.py`` and mounts whatever ``router`` attribute it finds at
``/api/plugins/<name>`` (``hermes_cli/web_server_dashboard.py:1478``), and FastAPI is present there. In
tests and in the gateway process it may not be. So the routes are declared here as plain data with pure
handlers, and ``build_router()`` — the only function that touches FastAPI — wires that table to an
``APIRouter`` at call time. CI can therefore assert the exact public surface without a web framework.

Handlers are read-only, and that is the design rather than a phase: every mutation goes through
``ctx.register_rpc`` (``orchestrator/rpc.py``), because that is the channel the desktop actually uses, the
one whose ``session_id`` we can audit, and the only door the host documents for a plugin to act on the
user's behalf (``hermes_cli/plugin_rpc.py:18``). A POST route here would open a second mutation surface
behind authentication we do not control, reachable without the click that ``confirmed`` stands for
(ARCHITECTURE.md § 3, § 16).
"""

from __future__ import annotations

import re
from typing import Any, Callable

from . import diagnostics, revisions, templates, transfer, views, worker_trail
from .version import PLUGIN_ID, VERSION

#: Mount prefix used by the host. We declare paths relative to it and never hardcode a port or host.
API_PREFIX = f"/api/plugins/{PLUGIN_ID}"
API_PREFIX_EVIDENCE = "hermes_cli/web_server_dashboard.py:1478 (include_router prefix)"

Handler = Callable[[dict[str, Any], dict[str, Any]], tuple[int, Any]]


def _int(value: Any, default: int) -> int:
    try:
        return int(str(value))
    except (TypeError, ValueError):
        return default


# --- handlers -----------------------------------------------------------------

def http_health(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """Liveness for the pane: cheap, no database opens, no inference."""
    return 200, {"ok": True, "plugin_id": PLUGIN_ID, "plugin_version": VERSION,
                 "served_by": "dashboard_plugin_api"}


def http_status(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    return 200, views.status(query.get("workflow_id") or None,
                             include_preflight=str(query.get("preflight", "")).lower()
                             in ("1", "true", "yes"))


def http_events(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    types = [t for t in str(query.get("types") or "").split(",") if t] or None
    return 200, views.events(_int(query.get("after"), 0), _int(query.get("limit"), 0),
                             query.get("workflow_id") or None, types)


def http_preflight(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    return 200, views.preflight_report(persist=False, served_by="http")


def http_workflows(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    return 200, views.status(None, include_preflight=False)


def http_workflow(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    detail = views.workflow_detail(path.get("workflow_id") or "")
    return (404, detail) if detail.get("not_found") else (200, detail)


def http_validate(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """The Validator's answer for one stored revision, with live probes.

    A read, and it stays one. Where the RPC door and the agent tool also record the policy question they
    just answered (`orchestrator.actions.validate_workflow` writes one `policy_decision` row), this handler
    writes nothing: the pane polls, and a poll that left an audit row every few seconds would bury the
    attempts the audit table exists to keep. The *answer* is identical across all three doors — a test
    asserts that, and asserts that the route leaves the table untouched.
    """
    report = views.validate_head(path.get("workflow_id") or "",
                                 caller=query.get("caller") or "agent")
    if report.get("bad_request"):
        # A wrong caller name or a missing id is the client's mistake, not ours and not the plan's.
        return 400, report
    if report.get("unknown_workflow") or report.get("not_found"):
        return 404, report
    if report.get("revision") is None and report.get("error"):
        return 404, report
    return (200, report) if report.get("ok") else (422, report)


def http_agents(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    body = views.agents()
    return (200, body) if body.get("ok") else (503, body)


def http_dry_run(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """What starting this workflow would do, computed without doing it (REQUIREMENTS 39.4).

    A read in the strict sense: no audit row, no event, no Kanban write, no model call — the tests dump
    the whole database before and after and compare.
    """
    from . import dryrun  # local: dryrun reuses the write engine's read helpers, which import views
    body = dryrun.simulate(path.get("workflow_id") or "")
    if body.get("ok"):
        return 200, body
    if body.get("bad_request"):
        return 400, body
    if body.get("unknown_workflow"):
        return 404, body
    return 409, body  # the workflow exists but has no revision to simulate yet


def http_projects(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    include = str(query.get("include_archived", "0")).lower() in ("1", "true", "yes", "on")
    return 200, views.projects(include_archived=include)


def http_settings(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    from . import settings as settings_mod
    return 200, settings_mod.read(project_id=str(query.get("project_id") or "") or None)


def http_board(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    preview = str(query.get("preview", "1")).lower() not in ("0", "false", "no")
    body = views.board_view(query.get("board") or None,
                            status=query.get("status") or None,
                            assignee=query.get("assignee") or None,
                            limit=_int(query.get("limit"), 200), preview_import=preview)
    return (200, body) if body.get("ok") else (503, body)


def http_runs(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """Every attempt the board recorded for the plan's cards, for the replay."""
    body = views.workflow_runs(path.get("workflow_id") or "")
    return (200, body) if body.get("ok") else (404, body)


def http_report(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """The closing report (HP.15), from records only."""
    body = views.closing_report(path.get("workflow_id") or "")
    return (200, body) if body.get("ok") else (404, body)


def http_templates(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """Built-in templates and your own, each with its graph."""
    return 200, templates.list_templates()


def http_revisions(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """A plan's revisions, newest first: reason, change against the previous one, impact on existing cards."""
    try:
        limit = int(query.get("limit") or revisions.MAX_REVISIONS)
    except (TypeError, ValueError):
        limit = revisions.MAX_REVISIONS
    body = revisions.history(path.get("workflow_id") or "", limit=limit)
    return (200, body) if body.get("ok") else (404 if body.get("not_found") else 400, body)


def http_diagnostics(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """The diagnostics bundle: versions, counts, probes and recent problems, redacted for sharing."""
    return 200, diagnostics.bundle()


def http_project_export(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """A project export: a read whose answer is the file's content (the pane saves it)."""
    body = transfer.export_project(path.get("project_id") or "")
    return (200, body) if body.get("ok") else (404 if body.get("not_found") else 400, body)


def http_worker_trail(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """A running card's recent tool calls by name; which worker session is the board's own record."""
    many = [t for t in str(query.get("task_ids") or "").split(",") if t.strip()]
    if many:
        return 200, worker_trail.worker_trails(many, board=query.get("board") or None)
    task_id = str(query.get("task_id") or "").strip()
    if not task_id:
        # No card named: nothing to read, and the answer says so (every route answers an empty call).
        return 200, {"ok": True, "task_id": None, "steps": [], "running": False,
                     "gaps": ["name a card (task_id) to read its worker's tool calls"]}
    return 200, worker_trail.worker_trail(task_id, board=query.get("board") or None)


def http_policy(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    return 200, views.policy_view(query.get("mode") or None)


def http_drift(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """Plan-vs-board drift, read-only; repairs are applied by a sweep, never by a GET."""
    body = views.drift(workflow_id=query.get("workflow_id") or None,
                       board=query.get("board") or None)
    if body.get("ok"):
        return 200, body
    return (404, body) if body.get("unknown_workflow") else (503, body)


def http_advisor(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    """The advisor's last sweep, its open items, spent budget and the cron door's real state."""
    body = views.advisor(workflow_id=query.get("workflow_id") or None,
                         limit=_int(query.get("limit"), 60))
    return (200, body) if body.get("ok") else (503, body)


def http_attention(query: dict[str, Any], path: dict[str, Any]) -> tuple[int, Any]:
    return 200, views.attention(workflow_id=query.get("workflow_id") or None,
                                state=query.get("state") or "open",
                                limit=_int(query.get("limit"), 60))


ROUTES: tuple[dict[str, Any], ...] = (
    {"method": "GET", "path": "/health", "handler": http_health, "params": (),
     "summary": "Liveness and plugin version."},
    {"method": "GET", "path": "/status", "handler": http_status, "params": ("workflow_id", "preflight"),
     "summary": "All workflows (or one), their mode, event totals, a fresh Kanban read."},
    {"method": "GET", "path": "/events", "handler": http_events,
     "params": ("after", "limit", "workflow_id", "types"),
     "summary": "One page of the append-only event log plus the cursor to continue."},
    {"method": "GET", "path": "/preflight", "handler": http_preflight, "params": (),
     "summary": "Capability probe with evidence and fallbacks; nothing is claimed that was not run."},
    {"method": "GET", "path": "/workflows", "handler": http_workflows, "params": (),
     "summary": "Workflow list (same read model as /status)."},
    {"method": "GET", "path": "/workflows/{workflow_id}", "handler": http_workflow,
     "params": ("workflow_id",), "summary": "One workflow: head revision, graph, policy, projection."},
    {"method": "GET", "path": "/workflows/{workflow_id}/validate", "handler": http_validate,
     "params": ("workflow_id", "caller"),
     "summary": "Re-validate the head revision with live probes. 422 when the graph is invalid."},
    {"method": "GET", "path": "/workflows/{workflow_id}/dry-run", "handler": http_dry_run,
     "params": ("workflow_id",),
     "summary": "What a start would do — tasks, waves, agents, permissions, bottlenecks, risks — "
                "computed without writing anything."},
    {"method": "GET", "path": "/agents", "handler": http_agents, "params": (), "degradable": True,
     "summary": "Agent registry: host profiles as capability, board assignees as presence."},
    {"method": "GET", "path": "/workflows/{workflow_id}/revisions", "handler": http_revisions,
     "params": ("workflow_id", "limit"),
     "summary": "The plan's revisions, newest first: the reason, what changed, and which existing cards it touches."},
    {"method": "GET", "path": "/workflows/{workflow_id}/runs", "handler": http_runs, "params": ("workflow_id",),
     "summary": "Every attempt the board recorded for the plan's cards (began, ended, outcome), for the replay."},
    {"method": "GET", "path": "/workflows/{workflow_id}/report", "handler": http_report, "params": ("workflow_id",),
     "summary": "The closing report: goal, steps with bot, state and board times, recoveries, open items, verdict."},
    {"method": "GET", "path": "/templates", "handler": http_templates, "params": (),
     "summary": "Workflow templates: the built-in ones and your own (one file each in the data folder), with graphs."},
    {"method": "GET", "path": "/diagnostics", "handler": http_diagnostics, "params": (),
     "summary": "A redacted support bundle: versions, data size and row counts, probes, recent problems."},
    {"method": "GET", "path": "/projects/{project_id}/export", "handler": http_project_export, "params": ("project_id",),
     "summary": "One project as a file: its plans with every revision and its settings; no bindings, no autonomy."},
    {"method": "GET", "path": "/projects", "handler": http_projects, "params": ("include_archived",),
     "summary": "Projects with their workflow counts; archived ones only when asked for."},
    {"method": "GET", "path": "/settings", "handler": http_settings, "params": ("project_id",),
     "summary": "Every orchestrator setting with its effective value and where it came from."},
    {"method": "GET", "path": "/board", "handler": http_board, "degradable": True,
     "params": ("board", "status", "assignee", "limit", "preview"),
     "summary": "Read-only Kanban page plus what an import would validate into."},
    {"method": "GET", "path": "/worker-trail", "handler": http_worker_trail, "params": ("task_id", "task_ids", "board"),
     "degradable": True,
     "summary": "Running cards' recent tool calls, by name only, read-only from their workers' session stores "
                "(one card: task_id; several, one board read: task_ids=a,b)."},
    {"method": "GET", "path": "/policy", "handler": http_policy, "params": ("mode",),
     "summary": "The autonomy table as the engine enforces it, plus stored policies."},
    {"method": "GET", "path": "/attention", "handler": http_attention,
     "params": ("workflow_id", "state", "limit"),
     "summary": "Needs Attention items, each with a live read of the task it points at."},
    {"method": "GET", "path": "/drift", "handler": http_drift, "params": ("workflow_id", "board"),
     "degradable": True,
     "summary": "Read-only drift between the head revision and the board; a GET never repairs anything."},
    {"method": "GET", "path": "/advisor", "handler": http_advisor,
     "params": ("workflow_id", "limit"), "degradable": True,
     "summary": "Advisor read model: last sweep and cost, open items by cause, recovery budget, "
                "and whether the host's cron door exists."},
)



def _route_pattern(template: str) -> re.Pattern[str]:
    return re.compile("^" + re.sub(r"\{(\w+)\}", r"(?P<\1>[^/?#]+)", template) + "$")


_GET_PATTERNS = tuple((_route_pattern(r["path"]), r) for r in ROUTES if r["method"] == "GET")


def _unquote(text: str) -> str:
    """Percent-decoding of what the pane's ``encodeURIComponent`` produces (``%XX`` in UTF-8, no ``+``).
    Written out because ``urllib`` is outside this package's import allow-list (tools/check_imports.py)."""
    out = bytearray()
    i = 0
    while i < len(text):
        chunk = text[i:i + 3]
        if text[i] == "%" and len(chunk) == 3 and all(c in "0123456789abcdefABCDEF" for c in chunk[1:]):
            out.append(int(chunk[1:], 16))
            i += 3
        else:
            out += text[i].encode("utf-8")
            i += 1
    return out.decode("utf-8", "replace")


def _query(text: str) -> dict[str, str]:
    pairs: dict[str, str] = {}
    for part in text.split("&"):
        if not part:
            continue
        name, _, value = part.partition("=")
        pairs[_unquote(name)] = _unquote(value)
    return pairs


def resolve_get(target: str) -> tuple[dict[str, Any], dict[str, str], dict[str, str]] | None:
    """``(route, path_params, query)`` for a path relative to ``API_PREFIX`` — ``/workflows/wf_1?x=y`` — or
    None. Only the GET table is searched: the read verb (``rpc.read_handler``) can reach nothing else. A path
    that is not a plain absolute path (a scheme, a host, ``..``) resolves to nothing rather than being
    normalised into something else."""
    if not isinstance(target, str) or not target.startswith("/") or target.startswith("//") or "://" in target:
        return None
    path, _, query = target.split("#", 1)[0].partition("?")
    if ".." in path.split("/"):
        return None
    for pattern, route in _GET_PATTERNS:
        found = pattern.match(path)
        if found:
            return route, {k: _unquote(v) for k, v in found.groupdict().items()}, _query(query)
    return None


def build_router(health_extra: Callable[[], dict] | None = None):
    """Wire ROUTES to a FastAPI ``APIRouter``. Imports FastAPI only when actually called.

    The host includes the returned router with its own prefix and its own auth dependencies; we add
    neither a prefix nor a port, and we never bind a socket (Standalone runs with zero extra infra).

    ``health_extra`` lets the importing process — the dashboard server, which is the only place these
    routes exist — contribute its own local facts to ``/health`` without this module knowing anything
    about it.
    """
    try:
        from fastapi import APIRouter
    except ModuleNotFoundError:
        # A gateway process without FastAPI has no dashboard server to mount us in, so the honest
        # answer is "no router" — not an exception that takes the whole plugin import down with it.
        # The caller (dashboard/plugin_api.py) turns None into "this half is unavailable".
        return None

    router = APIRouter()
    for route in ROUTES:
        _attach(router, route, health_extra if route["path"] == "/health" else None)
    return router


def _attach(router, route: dict[str, Any], health_extra: Callable[[], dict] | None = None) -> None:
    from fastapi import Request
    from fastapi.responses import JSONResponse

    handler: Handler = route["handler"]

    def endpoint(request):  # one closure per route; the table stays the source of truth
        status_code, payload = handler(dict(request.query_params), dict(request.path_params))
        if health_extra is not None and isinstance(payload, dict):
            payload = {**payload, "host_process": health_extra()}
        return JSONResponse(payload, status_code=status_code)

    # A postponed, locally scoped annotation becomes a required query parameter.
    endpoint.__annotations__["request"] = Request
    endpoint.__name__ = f"route_{route['method'].lower()}_{route['path'].strip('/').replace('/', '_')}"
    endpoint.__doc__ = route["summary"]
    router.add_api_route(route["path"], endpoint, methods=[route["method"]], summary=route["summary"])


def surface() -> dict[str, Any]:
    """The public HTTP surface as data — used by the drift test and printable in docs."""
    return {
        "prefix": API_PREFIX,
        "prefix_evidence": API_PREFIX_EVIDENCE,
        "routes": [{"method": r["method"], "path": r["path"], "params": list(r["params"]),
                    "summary": r["summary"], "degradable": bool(r.get("degradable"))}
                   for r in ROUTES],
        "note": "A degradable route answers 503 with `gaps` when a host read it depends on is "
                "unavailable, instead of 200 with invented data. GET-only by design, not per phase: "
                "every mutation goes through ctx.register_rpc, the channel whose session_id we can "
                "audit and whose click is what `confirmed` stands for. A POST route here would be a "
                "second mutation surface behind authentication we do not control.",
    }
