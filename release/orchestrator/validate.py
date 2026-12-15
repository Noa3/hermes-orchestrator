"""The Validator: pure rule checks over a workflow revision, never a partial pass.

Rule ids V1-V13 are the ones documented in ``ARCHITECTURE.md`` § 7 — the table there is the contract
and each check below says which rule it implements. The Validator returns a report; it never mutates
state and never touches Kanban. Applying a revision means the Validator said ``ok`` for the exact
content hash that is about to be written (ARCHITECTURE.md § 7: "an apply takes the plan's content
hash, and a stale hash is a conflict, not a warning").

Input it is given, and what it refuses to assume:

``registry``      the current Registry probe (who exists, which tools their profile enables). When it
                  is unavailable we do **not** pass V6: we emit a warning plus an explicit gap, so the
                  UI shows "not checked" instead of a green tick. That is P8 in PLUGIN_MINING.md.
``projection``    node states as the board shows them now (``reconcile.board_projection``), for V8 only.
``mode``          the autonomy mode, for V3 and V12 via :mod:`orchestrator.policy`.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Iterable, Mapping, Sequence

from . import policy
from .model import CONTROL_NODE_TYPES, Graph, Node, utc_now

# Our own limits. Kanban's create_task applies no title length check
# (hermes_cli/kanban_db.py:1121-1133), so this is ours, chosen for board legibility.
MAX_TITLE_CHARS = 140
# Depth cap for the iterative traversals: a guard against a pathological graph, not a feature limit.
TRAVERSAL_CAP = 20000

NODE_ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,63}$")


@dataclass(frozen=True)
class Finding:
    rule: str
    message: str
    node_ids: tuple[str, ...] = ()
    severity: str = "error"

    def to_dict(self) -> dict[str, Any]:
        return {"rule": self.rule, "message": self.message, "severity": self.severity,
                "node_ids": list(self.node_ids)}


@dataclass(frozen=True)
class ValidationReport:
    ok: bool
    content_hash: str
    findings: tuple[Finding, ...] = ()
    estimated: dict[str, Any] = field(default_factory=dict)
    gaps: tuple[str, ...] = ()
    checked_at: str = field(default_factory=utc_now)

    @property
    def errors(self) -> tuple[Finding, ...]:
        return tuple(f for f in self.findings if f.severity == "error")

    @property
    def warnings(self) -> tuple[Finding, ...]:
        return tuple(f for f in self.findings if f.severity == "warning")

    def to_dict(self) -> dict[str, Any]:
        return {
            "ok": self.ok,
            "content_hash": self.content_hash,
            "errors": [f.to_dict() for f in self.errors],
            "warnings": [f.to_dict() for f in self.warnings],
            "estimated": self.estimated,
            "gaps": list(self.gaps),
            "checked_at": self.checked_at,
        }


def _adjacency(graph: Graph) -> dict[str, list[str]]:
    out: dict[str, list[str]] = {n.id: [] for n in graph.nodes}
    for edge in graph.edges:
        if edge.source in out:
            out[edge.source].append(edge.target)
    return out


def find_cycle(graph: Graph) -> tuple[str, ...] | None:
    """Iterative DFS cycle detection; returns the member ids of one cycle band, or ``None``.

    No recursion on purpose (V2): a graph is user-supplied and a deep chain must not cost us the
    process. The walk itself is capped so a pathological input terminates.
    """
    adj = _adjacency(graph)
    WHITE, GREY, BLACK = 0, 1, 2
    colour: dict[str, int] = {node_id: WHITE for node_id in adj}
    steps = 0
    for root in adj:
        if colour[root] != WHITE:
            continue
        stack: list[tuple[str, Any]] = [(root, iter(adj[root]))]
        path: list[str] = [root]
        colour[root] = GREY
        while stack:
            steps += 1
            if steps > TRAVERSAL_CAP:
                return tuple(path)
            node_id, children = stack[-1]
            nxt = next(children, None)
            if nxt is None:
                colour[node_id] = BLACK
                stack.pop()
                if path:
                    path.pop()
                continue
            if nxt not in colour:
                continue
            if colour[nxt] == GREY:
                return tuple(path[path.index(nxt):] if nxt in path else (node_id, nxt))
            if colour[nxt] == WHITE:
                colour[nxt] = GREY
                path.append(nxt)
                stack.append((nxt, iter(adj[nxt])))
    return None


def _topo_order(graph: Graph) -> dict[str, int]:
    """Kahn's algorithm, iterative. Only called when the graph is acyclic."""
    adj = _adjacency(graph)
    indeg = {node_id: 0 for node_id in adj}
    for edge in graph.edges:
        if edge.target in indeg:
            indeg[edge.target] += 1
    queue = [node_id for node_id, deg in indeg.items() if deg == 0]
    order: dict[str, int] = {}
    while queue:
        node_id = queue.pop(0)
        order[node_id] = len(order)
        for nxt in adj.get(node_id, []):
            if nxt in indeg:
                indeg[nxt] -= 1
                if indeg[nxt] == 0:
                    queue.append(nxt)
    return order


def _reachable(graph: Graph) -> set[str]:
    roots = [n.id for n in graph.nodes if not graph.incoming(n.id)]
    seen: set[str] = set()
    stack = list(roots)
    steps = 0
    while stack and steps <= TRAVERSAL_CAP:
        steps += 1
        node_id = stack.pop()
        if node_id in seen:
            continue
        seen.add(node_id)
        stack.extend(e.target for e in graph.outgoing(node_id))
    return seen


def _reachability_depth(graph: Graph) -> int:
    """Longest path length in edges, computed on the acyclic order."""
    order = _topo_order(graph)
    adj = _adjacency(graph)
    depth = {node_id: 0 for node_id in adj}
    for node_id in sorted(adj, key=lambda k: order.get(k, 0)):
        for nxt in adj.get(node_id, []):
            if nxt in depth:
                depth[nxt] = max(depth[nxt], depth[node_id] + 1)
    return max(depth.values(), default=0)


def parallel_width(graph: Graph, node_ids: Iterable[str]) -> int:
    """The most of ``node_ids`` that can ever run at the same time (*Cards at once*, MASTER_ROADMAP M102-5).

    A step runs only once every step it waits on — through any path, control nodes included — has finished, so
    two steps can run together only if neither reaches the other. The answer is the largest such set: by
    Dilworth's theorem, the number of steps minus a maximum matching of "reaches" between them. Plans are small
    (V5: 60 nodes), so plain augmenting paths are enough; the validator has already refused cycles.
    """
    ids = list(dict.fromkeys(str(n) for n in node_ids))
    adj = _adjacency(graph)
    reach: dict[str, set[str]] = {}
    for start in ids:
        seen: set[str] = set()
        stack = list(adj.get(start, ()))
        while stack:
            cur = stack.pop()
            if cur not in seen:
                seen.add(cur)
                stack.extend(adj.get(cur, ()))
        reach[start] = seen
    match: dict[str, str] = {}

    def augment(u: str, tried: set[str]) -> bool:
        for v in ids:
            if v in reach[u] and v not in tried:
                tried.add(v)
                if v not in match or augment(match[v], tried):
                    match[v] = u
                    return True
        return False

    return len(ids) - sum(1 for u in ids if augment(u, set()))


def held_by_parallel_limit(width: int, cap: int) -> str:
    """Why a start left a step without a card: the words the start and its dry run both give."""
    return (f"Cards at once is {cap}: with this card, {width} of the plan's unfinished cards could run at the same "
            f"time, so it was not created; start it again when one of them has finished")


def probe_assignees(registry: Mapping[str, Any] | None) -> set[str] | None:
    """The assignee names a Registry probe actually knows, or ``None`` when it knows nothing.

    ``None`` means "this probe cannot answer", which V6 must report as a gap rather than treat as an
    empty set: an empty set would make every assignee in the plan fail V6 and read as a validation
    failure instead of a missing capability. The three shapes a probe arrives in are all accepted,
    because they come from three different host reads — the profile/agent list (``agents[].name``),
    the board's own ``distinct tasks.assignee`` history (``observed_assignees``), and the plain
    ``assignees`` list of :func:`orchestrator.kanban_view.assignee_probe`.
    """
    if registry is None:
        return None
    names: set[str] = set()
    for key in ("assignees", "observed_assignees", "agents"):
        for item in registry.get(key) or ():
            if isinstance(item, str):
                if item.strip():
                    names.add(item.strip())
            elif isinstance(item, Mapping):
                for field in ("name", "assignee", "profile"):
                    value = item.get(field)
                    if isinstance(value, str) and value.strip():
                        names.add(value.strip())
    capabilities = registry.get("capabilities")
    if isinstance(capabilities, Mapping):
        names.update(str(k).strip() for k in capabilities if str(k).strip())
    return names or None


def reviewed_work(graph: Graph, review_id: str) -> list[str]:
    """The task-like nodes a review node reviews: its nearest predecessors that are work, looking through control
    nodes (parallel, merge, branch, …). Shared by V15 and ``create_tasks``, so both judge the same nodes."""
    parents: dict[str, list[str]] = {}
    for edge in graph.edges:
        parents.setdefault(edge.target, []).append(edge.source)
    kinds = {n.id: n.type for n in graph.nodes}
    found: list[str] = []
    seen: set[str] = set()
    stack = list(parents.get(review_id, []))
    while stack:
        nid = stack.pop()
        if nid in seen:
            continue
        seen.add(nid)
        if kinds.get(nid) in CONTROL_NODE_TYPES:
            stack.extend(parents.get(nid, []))
        elif kinds.get(nid) in ("task", "review", "recovery"):
            found.append(nid)
    return sorted(found)


def validate_graph(
    graph: Graph,
    *,
    limits: policy.Limits | None = None,
    mode: str = "manual",
    registry: dict[str, Any] | None = None,
    projection: dict[str, str] | None = None,
    bindings: dict[str, str] | None = None,
    boards: Sequence[str] | None = None,
    workflow_board: str | None = None,
    caller: str = "agent",
    allowed_assignees: Sequence[str] | None = None,
) -> ValidationReport:
    findings: list[Finding] = []
    gaps: list[str] = []
    lim = limits or policy.Limits()
    add = findings.append

    # V1 — ids unique, well-formed, edge endpoints exist.
    seen_ids: set[str] = set()
    dupes: set[str] = set()
    for node in graph.nodes:
        if node.id in seen_ids:
            dupes.add(node.id)
        seen_ids.add(node.id)
        if not NODE_ID_RE.match(node.id):
            add(Finding("V1", f"node id {node.id!r} is not a safe identifier", (node.id,)))
    if dupes:
        add(Finding("V1", f"duplicate node ids: {sorted(dupes)}", tuple(sorted(dupes))))
    for edge in graph.edges:
        missing = [x for x in (edge.source, edge.target) if x not in seen_ids]
        if missing:
            add(Finding("V1", f"edge {edge.source}->{edge.target} references unknown node(s) "
                              f"{missing}", tuple(missing)))
        if edge.source == edge.target:
            add(Finding("V1", f"node {edge.source} depends on itself", (edge.source,)))

    # V4 — type legality.
    for node in graph.nodes:
        if node.type not in CONTROL_NODE_TYPES and node.type not in ("task", "review", "recovery"):
            add(Finding("V4", f"node {node.id} has unknown type {node.type!r}", (node.id,)))
            continue
        if node.type == "merge" and len(graph.incoming(node.id)) < 2:
            add(Finding("V4", f"merge node {node.id} needs at least 2 parents, has "
                              f"{len(graph.incoming(node.id))}", (node.id,)))
        if node.type == "branch":
            outs = graph.outgoing(node.id)
            if len(outs) < 2:
                add(Finding("V4", f"branch node {node.id} needs at least 2 outgoing edges", (node.id,)))
            conditions = [e.condition for e in outs]
            if any(not c for c in conditions):
                add(Finding("V4", f"every outgoing edge of branch {node.id} needs a condition", (node.id,)))
            concrete = [c for c in conditions if c and c not in ("else", "default")]
            if len(concrete) != len(set(concrete)):
                add(Finding("V4", f"branch {node.id} conditions are not mutually exclusive", (node.id,)))
            if len(conditions) - len(concrete) > 1:
                add(Finding("V4", f"branch {node.id} has more than one default edge", (node.id,)))
        if node.type == "parallel" and len(graph.outgoing(node.id)) < 2:
            add(Finding("V4", f"parallel node {node.id} fans out to fewer than 2 targets", (node.id,)))
        if node.type == "barrier" and not graph.incoming(node.id):
            add(Finding("V4", f"barrier node {node.id} has no incoming edge", (node.id,)))
        if node.type == "terminal" and graph.outgoing(node.id):
            add(Finding("V4", f"terminal node {node.id} has outgoing edges", (node.id,)))
        if not node.is_task and (node.assignee or node.prompt):
            add(Finding("V4", f"control node {node.id} ({node.type}) carries an assignee or prompt; "
                              f"only task nodes map to Kanban", (node.id,)))
        if node.type == "recovery" and node.max_automatic_retries > lim.max_automatic_retries:
            add(Finding("V11", f"recovery node {node.id} allows {node.max_automatic_retries} retries, "
                               f"policy limit is {lim.max_automatic_retries}", (node.id,)))
    if not any(n.type == "terminal" for n in graph.nodes):
        add(Finding("V4", "the graph has no terminal node; nothing can be reported as done"))

    # V2 — acyclic. Everything below that needs an order is skipped while a cycle exists.
    cycle = find_cycle(graph)
    if cycle:
        add(Finding("V2", f"cycle detected among: {', '.join(cycle)}", cycle))

    # V3 — assignee candidate; `unassigned` is Manual-only.
    for node in graph.nodes:
        if node.type == "terminal":
            continue
        if node.assignee in (None, "", "unassigned"):
            if mode != policy.MANUAL:
                add(Finding("V3", f"node {node.id} is unassigned; only Manual mode may run "
                                  f"unassigned work", (node.id,)))
            continue
        if node.type not in ("task", "review", "recovery"):
            continue

    # V15 — an independent review: a review node is not given to the bot that did the work it reviews. An error
    # only when another bot could review (the allowed agents, else the probe's bots; unknown counts as "could");
    # with a single bot an independent review is impossible, and refusing would leave the plan unfinishable, so
    # it is a warning that says so.
    by_id = {n.id: n for n in graph.nodes}
    probed = probe_assignees(registry)
    candidates = set(allowed_assignees) if allowed_assignees else probed
    for node in graph.nodes:
        if node.type != "review" or not node.assignee or node.assignee == "unassigned":
            continue
        authors = [w for w in reviewed_work(graph, node.id)
                   if by_id[w].assignee and by_id[w].assignee == node.assignee]
        if not authors:
            continue
        if candidates is not None and not (candidates - {node.assignee}):
            add(Finding("V15", f"review {node.id} is done by {node.assignee!r}, who also does {', '.join(authors)}: "
                               f"not independent, because {node.assignee!r} is the only bot available",
                        (node.id, *authors), severity="warning"))
        else:
            add(Finding("V15", f"review {node.id} is assigned to {node.assignee!r}, who also does "
                               f"{', '.join(authors)} — a review must be independent of the work it checks",
                        (node.id, *authors)))

    # V14 — when the person limited which bots get work (Settings ▸ allowed agents), a plan names only those.
    if allowed_assignees:
        allowed = set(allowed_assignees)
        for node in graph.nodes:
            if node.is_task and node.assignee and node.assignee != "unassigned" and node.assignee not in allowed:
                add(Finding("V14", f"assignee {node.assignee!r} for node {node.id} is not among the allowed agents "
                                   f"({', '.join(sorted(allowed))})", (node.id,)))

    # V6 — the assignee must exist in the CURRENT probe (P8: never assumed).
    known = probe_assignees(registry)
    if known is not None:
        for node in graph.nodes:
            if not node.is_task or not node.assignee or node.assignee == "unassigned":
                continue
            if node.assignee not in known:
                add(Finding("V6", f"assignee {node.assignee!r} for node {node.id} is not in the "
                                  f"current Registry probe", (node.id,)))
            else:
                capabilities = (registry.get("capabilities") or {}).get(node.assignee)
                needed = node.limits.get("required_tools") or []
                if capabilities and needed:
                    lacking = [t for t in needed if t not in capabilities]
                    if lacking:
                        add(Finding("V6", f"assignee {node.assignee!r} profile does not enable the "
                                          f"tools node {node.id} needs: {lacking}", (node.id,)))
    else:
        gaps.append("Registry probe carries no assignee names: V6 (assignee exists + profile tools) "
                    "was NOT checked. The revision is not applied until it is.")
        add(Finding("V6", "assignee existence not verified: this Registry probe carries no assignee "
                          "names to check against", severity="warning"))

    # V7 — one bound Kanban task per node.
    if bindings:
        bound: dict[str, list[str]] = {}
        for node_id, task_id in bindings.items():
            bound.setdefault(node_id, []).append(task_id)
        for node_id, task_ids in bound.items():
            if len(set(task_ids)) > 1:
                add(Finding("V7", f"node {node_id} is bound to {len(set(task_ids))} Kanban tasks "
                                  f"({sorted(set(task_ids))}); one node maps to at most one", (node_id,)))
        for node_id in bound:
            if node_id not in seen_ids:
                add(Finding("V7", f"binding references unknown node {node_id}", (node_id,)))

    # V8 — a step waiting on one that failed starts only if that step is tried again. A warning: the plan is
    # still valid, and Needs Attention carries the decision. A finished predecessor is progress, not a finding
    # (until 1.0.2 this rule called every plan past its first step invalid).
    if projection:
        task_ids = {n.id for n in graph.nodes if n.is_task}
        for edge in graph.edges:
            if (edge.target in task_ids and projection.get(edge.source) == "failed"
                    and projection.get(edge.target) not in ("done", "failed", "cancelled")):
                add(Finding("V8", f"step {edge.target} waits on {edge.source}, which failed: it starts only if "
                                  f"{edge.source} is tried again", (edge.source, edge.target), severity="warning"))

    # V10 — title length, board sanity.
    for node in graph.nodes:
        if len(node.title) > MAX_TITLE_CHARS:
            add(Finding("V10", f"title of node {node.id} is {len(node.title)} chars, limit "
                               f"{MAX_TITLE_CHARS}", (node.id,)))
        if not node.title.strip():
            add(Finding("V10", f"node {node.id} has an empty title", (node.id,)))
        if node.board and boards is not None and node.board not in boards:
            add(Finding("V10", f"board {node.board!r} on node {node.id} is not a known board", (node.id,)))
        if workflow_board and node.board and node.board != workflow_board:
            add(Finding("V10", f"node {node.id} uses board {node.board!r} but the workflow board is "
                               f"{workflow_board!r}", (node.id,)))
    # The workflow's own board is the slug every single create will carry, and Hermes refuses to open a
    # board it never created (`kanban_db_connect._refuse_dead_board_resurrection`, which answers "create
    # it with `hermes kanban boards create <slug>`"). Checking this only at apply time meant a plan could
    # be authored, validated, assigned and *then* fail on its first card — found by driving the real host
    # write path, not by reading it. `boards` is empty when nothing could be read, and an unknown board
    # is a gap someone reports, never a violation invented here.
    if workflow_board and boards and workflow_board not in boards:
        add(Finding("V10", f"board {workflow_board!r} is not a board this Hermes install has (known:"
                           f" {', '.join(sorted(boards)) or 'none'}). Every task here would be created on"
                           f" it and the host refuses a board it never created, so ask for"
                           f" `hermes kanban boards create {workflow_board}` first"))

    # V5 / V11 — width, depth, node count, and the policy limits a plan would exceed.
    estimated = estimate(graph)
    if len(graph.nodes) > lim.max_nodes:
        add(Finding("V5", f"{len(graph.nodes)} nodes exceeds the limit of {lim.max_nodes}"))
    if estimated["max_fan_out"] > lim.max_fan_out:
        add(Finding("V5", f"fan-out {estimated['max_fan_out']} exceeds the limit of {lim.max_fan_out}"))
    if cycle is None:
        depth = _reachability_depth(graph)
        estimated["depth"] = depth
        if depth > lim.max_depth:
            add(Finding("V5", f"depth {depth} exceeds the limit of {lim.max_depth}"))
    else:
        estimated["depth"] = None
        gaps.append("depth not computed: the graph is cyclic")
    if estimated["task_nodes"] > lim.max_parallel_tasks and _is_wide_fanout(graph):
        add(Finding("V11", f"{estimated['task_nodes']} task nodes with a fan-out wider than "
                           f"max_parallel_tasks={lim.max_parallel_tasks}; the plan would exceed the "
                           f"concurrency limit"))
    budget = estimated["budget_hint"]
    if budget and lim.max_cost_usd is not None and budget > lim.max_cost_usd:
        add(Finding("V11", f"plan budget hint {budget} USD exceeds the policy cap "
                           f"{lim.max_cost_usd} USD"))

    # V9 — unreachable nodes are a warning, never a silent pass.
    if cycle is None:
        reachable = _reachable(graph)
        orphans = sorted(set(seen_ids) - reachable)
        if orphans:
            add(Finding("V9", f"nodes unreachable from any root: {orphans}", tuple(orphans),
                        severity="warning"))

    # V12 — mode legality for this mutation, right now, for this caller.
    decision = policy.check("apply_revision", mode=mode, limits=lim, caller=caller)
    if not decision.allowed:
        add(Finding("V12", f"mode {mode!r} does not permit this change: {decision.reason}"))

    errors = [f for f in findings if f.severity == "error"]
    return ValidationReport(ok=not errors, content_hash=graph.content_hash(),
                            findings=tuple(findings), estimated=estimated, gaps=tuple(gaps))


def _is_wide_fanout(graph: Graph) -> bool:
    return any(len(graph.outgoing(n.id)) > 1 for n in graph.nodes if n.type == "parallel")


def estimate(graph: Graph) -> dict[str, Any]:
    """V13: our own numbers, computed from the plan.

    Hermes exposes a per-task estimate on Kanban's own namespace-locked dashboard routes, which a
    plugin router cannot reach; we never quote it as if we had. ``budget_hint`` is only present when
    a node carries an explicit ``budget_usd`` — otherwise it stays ``None`` instead of being guessed.
    """
    fan_out = max((len(graph.outgoing(n.id)) for n in graph.nodes), default=0)
    budgets = [n.limits.get("budget_usd") for n in graph.nodes]
    numeric = [b for b in budgets if isinstance(b, (int, float))]
    return {
        "node_count": len(graph.nodes),
        "task_nodes": sum(1 for n in graph.nodes if n.is_task),
        "control_nodes": sum(1 for n in graph.nodes if n.type in CONTROL_NODE_TYPES),
        "edge_count": len(graph.edges),
        "max_fan_out": fan_out,
        "assignees": sorted({n.assignee for n in graph.nodes if n.assignee}),
        "budget_hint": round(sum(numeric), 4) if numeric else None,
        "budget_source": "node limits (ours)" if numeric else "no per-node budget declared",
    }
