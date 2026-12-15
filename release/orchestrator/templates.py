"""Workflow templates (REQUIREMENTS 38.30): a few built in, and your own.

Your own templates are files — one JSON document per template in ``<data>/templates/`` — so a person can copy one to
another bot or keep it in a repository. Saving and deleting are confirmed writes (the pane's door, a literal
``true``) with an audit event; a template's graph passes the Validator when it is saved, without the registry
check (a template names roles, not necessarily the bots this install has — that check runs when a plan made from it
is stored). Using a template only fills the pane's "New workflow" form: nothing is stored until the person sends it.
A template carries a graph and nothing else — no bindings, no autonomy, no project.
"""

from __future__ import annotations

import json
import os
import re
import secrets
from datetime import datetime, timezone
from typing import Any, Mapping

from . import db as db_mod
from . import events as events_mod
from . import model
from . import paths as paths_mod
from . import store as store_mod
from . import validate as validate_mod
from .version import PLUGIN_ID, VERSION

TEMPLATE_DIR = "templates"
MAX_TEMPLATES = 200
TEMPLATE_ID = re.compile(r"tpl_[0-9a-f]{12}")


def _t(*nodes: tuple[str, str, str], edges: tuple[tuple[str, str], ...]) -> dict[str, Any]:
    return {"nodes": [{"id": i, "type": kind, "title": title} for i, kind, title in nodes],
            "edges": [{"source": a, "target": b} for a, b in edges]}


#: Built in: small, common shapes. Titles are what the planner or the person refines; nobody is assigned.
BUILTIN: tuple[dict[str, Any], ...] = (
    {"id": "builtin:single", "name": "One task", "description": "One task and done — for a small, clear request.",
     "graph": _t(("work", "task", "Do the work"), ("end", "terminal", "Done"), edges=(("work", "end"),))},
    {"id": "builtin:review", "name": "Build with review", "description": "Build it, then an independent review.",
     "graph": _t(("build", "task", "Build it"), ("review", "review", "Review the result"), ("end", "terminal", "Done"),
                 edges=(("build", "review"), ("review", "end")))},
    {"id": "builtin:research", "name": "Research and report",
     "description": "Two lines of research in parallel, one report from both, then a review.",
     "graph": _t(("split", "parallel", "fan out"), ("a", "task", "Research: first angle"),
                 ("b", "task", "Research: second angle"), ("join", "merge", "join"),
                 ("report", "task", "Write the report"), ("review", "review", "Review the report"),
                 ("end", "terminal", "Done"),
                 edges=(("split", "a"), ("split", "b"), ("a", "join"), ("b", "join"), ("join", "report"),
                        ("report", "review"), ("review", "end")))},
    {"id": "builtin:bugfix", "name": "Bug fix", "description": "Reproduce, fix, then verify that it is fixed.",
     "graph": _t(("repro", "task", "Reproduce the bug"), ("fix", "task", "Fix it"),
                 ("verify", "review", "Verify the fix"), ("end", "terminal", "Done"),
                 edges=(("repro", "fix"), ("fix", "verify"), ("verify", "end")))},
)


def _folder():
    return paths_mod.data_dir() / TEMPLATE_DIR


def _answer(origin: Any, action: str, *, ok: bool, reason: str, effect: Mapping[str, Any] | None = None) -> dict[str, Any]:
    out = {"ok": ok, "action": action, "plugin_id": PLUGIN_ID, "plugin_version": VERSION, "door": origin.door,
           "reason": reason, "effect": dict(effect or {})}
    if not ok:
        out["error"] = reason
    return out


def list_templates() -> dict[str, Any]:
    """Built-in templates first, then your own, newest first. A file that cannot be read is named, not hidden."""
    own: list[dict[str, Any]] = []
    gaps: list[str] = []
    folder = _folder()
    if folder.is_dir():
        for path in sorted(folder.glob("tpl_*.json")):
            try:
                doc = json.loads(path.read_text(encoding="utf-8-sig"))
                own.append({"id": path.stem, "name": str(doc["name"]), "description": str(doc.get("description") or ""),
                            "graph": doc["graph"], "created_at": doc.get("created_at"), "builtin": False})
            except (OSError, ValueError, KeyError, TypeError) as exc:
                gaps.append(f"{path.name} could not be read: {type(exc).__name__}")
    own.sort(key=lambda t: str(t.get("created_at") or ""), reverse=True)
    builtin = [dict(t, builtin=True, created_at=None) for t in BUILTIN]
    return {"ok": True, "templates": builtin + own, "folder": TEMPLATE_DIR, "gaps": gaps}


def save_template(*, origin: Any, name: str, description: str = "", workflow_id: str | None = None,
                  graph: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """Save a plan's head graph (or a given graph) under a name, as one file."""
    action = "template.save"
    if not origin.confirmed:
        return _answer(origin, action, ok=False, reason="saving a template needs a ticked acknowledgement (confirmed must be true)")
    name = str(name or "").strip()[:120]
    if not name:
        return _answer(origin, action, ok=False, reason="a template needs a name")
    if workflow_id:
        conn = db_mod.connect()
        try:
            row = conn.execute("SELECT graph FROM workflow_revision WHERE workflow_id = ? ORDER BY revision DESC LIMIT 1",
                               (workflow_id,)).fetchone()
        finally:
            conn.close()
        if row is None:
            return _answer(origin, action, ok=False, reason=f"workflow {workflow_id!r} has no stored revision")
        graph = json.loads(row["graph"])
    if not isinstance(graph, Mapping):
        return _answer(origin, action, ok=False, reason="nothing to save: name a workflow or pass a graph")
    try:
        parsed = model.Graph.from_dict(dict(graph))
    except Exception as exc:
        return _answer(origin, action, ok=False, reason=f"the graph is not readable: {exc}")
    report = validate_mod.validate_graph(parsed, caller="user")
    if report.errors:
        return _answer(origin, action, ok=False, reason="the Validator refused this graph, so no template was saved: "
                       + "; ".join(f"{f.rule}: {f.message}" for f in report.errors[:3]))
    folder = _folder()
    folder.mkdir(parents=True, exist_ok=True)
    if len(list(folder.glob("tpl_*.json"))) >= MAX_TEMPLATES:
        return _answer(origin, action, ok=False, reason=f"at most {MAX_TEMPLATES} templates are kept; delete one first")
    template_id = f"tpl_{secrets.token_hex(6)}"
    doc = {"format": "hermes-orchestrator.template", "format_version": 1, "name": name,
           "description": str(description or "").strip()[:500], "graph": parsed.to_dict(),
           "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "source_workflow_id": workflow_id}
    target = folder / f"{template_id}.json"
    temp = folder / f".{template_id}.json.tmp"
    temp.write_text(json.dumps(doc, indent=2, ensure_ascii=False), encoding="utf-8", newline="\n")
    os.replace(temp, target)  # a reader never sees half a file
    db_mod.with_write(lambda conn: events_mod.append_event(
        conn, source=origin.event_source, source_ref=origin.source_ref, type="template.saved", workflow_id=workflow_id,
        actor=origin.actor, reason=f"saved template {name!r}", payload={"template_id": template_id, "nodes": len(parsed.nodes)}))
    return _answer(origin, action, ok=True, reason=f"saved template {name!r} ({len(parsed.nodes)} node(s))",
                   effect={"template_id": template_id, "file": f"{TEMPLATE_DIR}/{template_id}.json"})


def delete_template(*, origin: Any, template_id: str) -> dict[str, Any]:
    """Delete one of your own templates; a built-in one cannot be deleted."""
    action = "template.delete"
    if not origin.confirmed:
        return _answer(origin, action, ok=False, reason="deleting a template needs a ticked acknowledgement (confirmed must be true)")
    if str(template_id).startswith("builtin:"):
        return _answer(origin, action, ok=False, reason="a built-in template cannot be deleted")
    if not TEMPLATE_ID.fullmatch(str(template_id or "")):
        return _answer(origin, action, ok=False, reason=f"{template_id!r} is not a template id")
    path = _folder() / f"{template_id}.json"
    if not path.is_file():
        return _answer(origin, action, ok=False, reason=f"template {template_id!r} does not exist")
    path.unlink()
    db_mod.with_write(lambda conn: events_mod.append_event(
        conn, source=origin.event_source, source_ref=origin.source_ref, type="template.deleted",
        actor=origin.actor, reason=f"deleted template {template_id}", payload={"template_id": template_id}))
    return _answer(origin, action, ok=True, reason=f"deleted template {template_id}", effect={"template_id": template_id})
