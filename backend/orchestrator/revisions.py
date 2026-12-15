"""Re-planning made visible (REQUIREMENTS 38.11): a plan's revisions with the reason each was stored, what it changed
against the one before, and its impact on work that already exists.

A revision never edits a Kanban card — this plugin creates cards, it does not rewrite them — so a node that a new
revision changes or removes while it is bound to a card is reported as *impact*: the card stays as it was made. The
reason is the one the revision was stored with (`define_workflow`'s ``note``, kept as the reason of its
``orchestrator.workflow.defined`` event); without a note it is the store's own sentence. A read: nothing is written.
"""

from __future__ import annotations

import json
from typing import Any, Mapping

from . import db as db_mod

#: Node fields whose change is worth naming; ids are compared separately and layout is not part of a plan.
NODE_FIELDS = ("title", "type", "assignee", "prompt", "board", "limits", "condition")
MAX_REVISIONS = 50


def graph_diff(before: Mapping[str, Any] | None, after: Mapping[str, Any]) -> dict[str, Any]:
    """What ``after`` changes against ``before`` (``None``: the first revision, which adds everything)."""
    old = {str(n.get("id")): n for n in (before or {}).get("nodes", []) if isinstance(n, Mapping)}
    new = {str(n.get("id")): n for n in after.get("nodes", []) if isinstance(n, Mapping)}
    added = [{"id": i, "title": str(new[i].get("title") or i)} for i in new if i not in old]
    removed = [{"id": i, "title": str(old[i].get("title") or i)} for i in old if i not in new]
    changed = []
    for i in new:
        if i in old:
            fields = [f for f in NODE_FIELDS if old[i].get(f) != new[i].get(f)]
            if fields:
                changed.append({"id": i, "title": str(new[i].get("title") or i), "fields": fields})

    def edges(graph: Mapping[str, Any] | None) -> set[tuple[str, str, str]]:
        return {(str(e.get("source")), str(e.get("target")), str(e.get("condition") or ""))
                for e in (graph or {}).get("edges", []) if isinstance(e, Mapping)}

    before_edges, after_edges = edges(before), edges(after)
    return {"added": added, "removed": removed, "changed": changed,
            "edges_added": len(after_edges - before_edges), "edges_removed": len(before_edges - after_edges)}


def history(workflow_id: str, *, limit: int = MAX_REVISIONS) -> dict[str, Any]:
    """The newest ``limit`` revisions, newest first, each with ``reason``, ``change`` and ``impact``."""
    conn = db_mod.connect()
    try:
        if conn.execute("SELECT 1 FROM workflow WHERE id = ?", (workflow_id,)).fetchone() is None:
            return {"ok": False, "error": f"workflow {workflow_id!r} does not exist", "not_found": True}
        rows = conn.execute("SELECT revision, graph, content_hash, created_at, created_by FROM workflow_revision"
                            " WHERE workflow_id = ? ORDER BY revision", (workflow_id,)).fetchall()
        reasons: dict[int, str] = {}
        for event in conn.execute("SELECT reason, payload FROM event WHERE workflow_id = ?"
                                  " AND type = 'orchestrator.workflow.defined' ORDER BY id", (workflow_id,)).fetchall():
            try:
                revision = int(json.loads(event["payload"] or "{}").get("revision") or 0)
            except (TypeError, ValueError):
                continue
            if revision:
                reasons[revision] = str(event["reason"] or "")
        bound = {str(r["node_id"]): str(r["kanban_task_id"]) for r in conn.execute(
            "SELECT node_id, kanban_task_id FROM node_task_binding WHERE workflow_id = ?", (workflow_id,)).fetchall()}
    finally:
        conn.close()
    out: list[dict[str, Any]] = []
    previous: Mapping[str, Any] | None = None
    for row in rows:
        graph = json.loads(row["graph"])
        change = graph_diff(previous, graph)
        touched = [n["id"] for n in change["changed"]] + [n["id"] for n in change["removed"]] if previous else []
        impact = [{"node_id": node, "task_id": bound[node]} for node in touched if node in bound]
        out.append({"revision": int(row["revision"]), "created_at": row["created_at"], "created_by": row["created_by"],
                    "content_hash": row["content_hash"], "nodes": len(graph.get("nodes", [])),
                    "reason": reasons.get(int(row["revision"]), ""), "change": change, "impact": impact})
        previous = graph
    newest_first = list(reversed(out))[:max(1, int(limit))]
    return {"ok": True, "workflow_id": workflow_id, "revisions": newest_first, "total": len(out),
            "note": "a new revision never changes a card that was already made; impact names those nodes"}
