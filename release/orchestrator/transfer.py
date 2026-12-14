"""Project export, import and duplicate (REQUIREMENTS 38.2, and 38.26's "project export").

An export is a read: one JSON document with the project, its settings overrides and every revision of every
plan it holds, so a person can keep it, move it to another bot or machine, and bring it back. What it leaves out
is said in the document itself (``not_included``), and it leaves out everything that would *act* or that belongs
to a board rather than to the plan: Kanban bindings (the cards stay where they are; an imported plan starts
unbound), the autonomy of each plan and the project's ``default_autonomy`` override (a file must never raise what
the orchestrator may do on its own — imported plans start in Manual), events, Needs Attention items and planning
runs.

An import writes only after every graph of every revision has passed the Validator, so a broken file leaves
nothing half-written behind. Plans get new ids and new keys (``<key>@<new project id>``): reusing a key would
append the import as a revision of somebody else's plan. Revisions are replayed in order through the ordinary
``define_workflow`` door, so the policy, the audit events and the content hashes are the same as for a plan
written by hand. Duplicate is an import of an export, under a new name.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Mapping

from . import actions as actions_mod
from . import db as db_mod
from . import model
from . import settings as settings_mod
from . import store as store_mod
from . import validate as validate_mod
from .version import PLUGIN_ID, VERSION

FORMAT = "hermes-orchestrator.project"
FORMAT_VERSION = 1
#: Bounds an import is held to: generous for real projects, small enough that a stray file cannot flood us.
MAX_WORKFLOWS = 200
MAX_REVISIONS = 2000
#: Settings overrides that never travel: they would widen what the orchestrator may do on its own.
NOT_CARRIED_SETTINGS = ("default_autonomy",)
NOT_INCLUDED = (
    "Kanban bindings — the cards stay on their board; an imported plan starts unbound",
    "autonomy — every imported plan starts in Manual, and a project's default_autonomy override is not carried",
    "events, Needs Attention items and planning runs",
)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _answer(origin: Any, action: str, *, ok: bool, reason: str, effect: Mapping[str, Any] | None = None,
            gaps: list[str] | None = None) -> dict[str, Any]:
    out = {"ok": ok, "action": action, "plugin_id": PLUGIN_ID, "plugin_version": VERSION, "door": origin.door,
           "reason": reason, "gaps": list(gaps or []), "effect": dict(effect or {})}
    if not ok:
        out["error"] = reason
    return out


def export_project(project_id: str) -> dict[str, Any]:
    """The project as one document. A read: nothing is written, and the answer is the file's content."""
    conn = db_mod.connect()
    try:
        project = store_mod.get_project(conn, project_id)
        if project is None:
            return {"ok": False, "error": f"project {project_id!r} does not exist", "not_found": True}
        overrides = {k: v for k, v in settings_mod._stored(conn, project_id).items() if k not in NOT_CARRIED_SETTINGS}
        links = [str(r["workflow_id"]) for r in conn.execute(
            "SELECT workflow_id FROM project_workflow WHERE project_id = ? ORDER BY linked_at, workflow_id",
            (project_id,)).fetchall()]
        workflows = []
        for workflow_id in links:
            row = conn.execute("SELECT key, title, board FROM workflow WHERE id = ?", (workflow_id,)).fetchone()
            if row is None:
                continue
            revisions = [{"revision": int(r["revision"]), "graph": json.loads(r["graph"]),
                          "content_hash": r["content_hash"], "created_at": r["created_at"]}
                         for r in conn.execute("SELECT revision, graph, content_hash, created_at FROM workflow_revision"
                                               " WHERE workflow_id = ? ORDER BY revision", (workflow_id,)).fetchall()]
            workflows.append({"key": row["key"], "title": row["title"], "board": row["board"],
                              "revisions": revisions})
    finally:
        conn.close()
    return {
        "ok": True,
        "format": FORMAT,
        "format_version": FORMAT_VERSION,
        "exported_at": _now(),
        "exported_by": f"{PLUGIN_ID} {VERSION}",
        "project": {k: project.get(k) for k in ("name", "goal", "description", "repo_path")},
        "settings": overrides,
        "workflows": workflows,
        "not_included": list(NOT_INCLUDED),
    }


def _check(document: Any) -> tuple[str | None, list[dict[str, Any]]]:
    """Why this document cannot be imported (None when it can), and its plans as read."""
    if not isinstance(document, Mapping):
        return "the file is not a JSON object", []
    if document.get("format") != FORMAT:
        return f"this is not an orchestrator project export (format {document.get('format')!r})", []
    if document.get("format_version") != FORMAT_VERSION:
        return (f"this export has format version {document.get('format_version')!r}; this plugin reads version "
                f"{FORMAT_VERSION}"), []
    project = document.get("project")
    if not isinstance(project, Mapping) or not str(project.get("name") or "").strip():
        return "the export names no project", []
    plans = document.get("workflows")
    if not isinstance(plans, list):
        return "the export has no list of plans", []
    if len(plans) > MAX_WORKFLOWS:
        return f"the export holds {len(plans)} plans; at most {MAX_WORKFLOWS} are imported at once", []
    total = 0
    for index, plan in enumerate(plans, start=1):
        revisions = plan.get("revisions") if isinstance(plan, Mapping) else None
        if not isinstance(revisions, list) or not revisions:
            return f"plan {index} has no revisions", []
        total += len(revisions)
        if not str(plan.get("key") or "").strip():
            return f"plan {index} has no key", []
    if total > MAX_REVISIONS:
        return f"the export holds {total} revisions; at most {MAX_REVISIONS} are imported at once", []
    # Every graph through the Validator before anything is written: a broken file leaves nothing behind.
    for index, plan in enumerate(plans, start=1):
        for rev in plan["revisions"]:
            raw = rev.get("graph") if isinstance(rev, Mapping) else None
            if not isinstance(raw, dict):
                return f"plan {index} ({plan.get('title') or plan.get('key')}) has a revision without a graph", []
            try:
                graph = model.Graph.from_dict(raw)
            except Exception as exc:  # a malformed graph is the file's fault, said as such
                return f"plan {index} ({plan.get('title') or plan.get('key')}), revision {rev.get('revision')}: {exc}", []
            report = validate_mod.validate_graph(graph)
            if report.errors:
                found = "; ".join(f"{f.rule}: {f.message}" for f in report.errors[:3])
                return (f"plan {index} ({plan.get('title') or plan.get('key')}), revision {rev.get('revision')} "
                        f"does not validate: {found}"), []
    return None, list(plans)


def import_project(*, origin: Any, document: Any, name: str | None = None) -> dict[str, Any]:
    """A new project from an export: checked whole first, then written through the ordinary doors."""
    action = "project.import"
    if not origin.confirmed:
        return _answer(origin, action, ok=False,
                       reason="importing creates a project and its plans, so it needs a ticked acknowledgement "
                              "(confirmed must be true)")
    problem, plans = _check(document)
    if problem:
        return _answer(origin, action, ok=False, reason=f"nothing was imported: {problem}")
    source = document["project"]
    made = actions_mod.create_project(origin=origin, name=str(name or source.get("name")).strip(),
                                      goal=source.get("goal") or None, description=source.get("description") or None,
                                      repo_path=source.get("repo_path") or None)
    if not made.get("ok"):
        return _answer(origin, action, ok=False, reason=f"nothing was imported: {made.get('reason')}")
    project_id = str(made["effect"]["project_id"])
    gaps: list[str] = []
    for key, value in (document.get("settings") or {}).items():
        if key in NOT_CARRIED_SETTINGS:
            gaps.append(f"setting {key} was not carried over (a file never widens what the orchestrator may do)")
            continue
        written = settings_mod.write(origin=origin, key=str(key), value=value, project_id=project_id)
        if not written.get("ok"):
            gaps.append(f"setting {key} was not carried over: {written.get('reason')}")
    imported: list[dict[str, Any]] = []
    for plan in plans:
        key = f"{plan['key']}@{project_id}"
        workflow_id: str | None = None
        for rev in plan["revisions"]:
            out = actions_mod.define_workflow(
                origin=origin, key=key, graph=rev["graph"], title=plan.get("title") or None,
                project_id=project_id if workflow_id is None else None,
                note=f"imported: revision {rev.get('revision')} of {plan['key']!r}")
            if not out.get("ok"):
                # Checked above, so this is the store refusing (a concurrent writer, a full disk): say exactly
                # how far it got instead of pretending the import is whole.
                return _answer(origin, action, ok=False,
                               reason=f"the import stopped at plan {plan['key']!r}, revision {rev.get('revision')}: "
                                      f"{out.get('reason')}",
                               effect={"project_id": project_id, "workflows": imported}, gaps=gaps)
            workflow_id = str(out["workflow_id"])
        imported.append({"workflow_id": workflow_id, "key": key, "title": plan.get("title"),
                         "revisions": len(plan["revisions"])})
    revisions = sum(p["revisions"] for p in imported)
    return _answer(origin, action, ok=True,
                   reason=f"imported project {project_id!r} with {len(imported)} plan(s) and {revisions} revision(s); "
                          f"every plan starts as a draft in Manual, unbound",
                   effect={"project_id": project_id, "workflows": imported, "not_included": list(NOT_INCLUDED)},
                   gaps=gaps)


def duplicate_project(*, origin: Any, project_id: str, name: str | None = None) -> dict[str, Any]:
    """A copy of a project and its plans — the import of its own export, under a new name."""
    doc = export_project(project_id)
    if not doc.get("ok"):
        return _answer(origin, "project.duplicate", ok=False, reason=str(doc.get("error")))
    out = import_project(origin=origin, document=doc,
                         name=name or f"{doc['project']['name']} (copy)")
    out["action"] = "project.duplicate"
    return out
