"""Pure data model: the graph, the event, and the honesty envelope.

No I/O in this module. Everything here is unit-testable without a host, a database or a network,
which is what makes the validator in ``validate.py`` a gate we can actually trust in CI.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any

# The ten node types in ARCHITECTURE.md § 7. Control nodes never claim a Kanban task; task nodes
# always resolve to exactly one.
TASK_NODE_TYPES = ("task", "review", "recovery")
CONTROL_NODE_TYPES = ("split", "dependency", "parallel", "merge", "branch", "barrier", "terminal")
NODE_TYPES = TASK_NODE_TYPES + CONTROL_NODE_TYPES

WORKFLOW_STATUSES = ("draft", "validated", "running", "paused", "blocked", "completed", "abandoned")

# Node states are a projection over Kanban plus our own log (ARCHITECTURE.md § 8). ``inferred`` is
# only ever set when we reconstructed a transition from a read rather than observed it.
NODE_STATES = ("pending", "ready", "claimed", "running", "blocked", "done", "failed", "stale")

#: The one node state that means finished. Named rather than spelled `"done"` at each call site, because
#: "is this card finished?" is a question with an auditable answer and a typo in the comparison would
#: silently turn every completion check into "nothing is done".
DONE_STATE = "done"


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def host_timestamp(value: Any) -> datetime | None:
    """Read a Kanban timestamp as an aware UTC datetime, or ``None`` when it cannot be read.

    The `tasks` table keeps ``created_at`` / ``started_at`` / ``completed_at`` as **epoch seconds** — the
    same unit as ``claim_expires``, which the host computes as ``int(time.time()) + ttl`` — while our own
    columns are ISO-8601 strings. Reading only the ISO form is not a harmless simplification: every
    duration built on a board timestamp silently ages nothing, which is exactly how § 8's "running for X"
    stayed invisible against a real board. A bare number is therefore read as epoch seconds, UTC; anything
    else returns ``None`` so the caller says it does not know instead of guessing.
    """
    if value is None:
        return None
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        try:
            return datetime.fromtimestamp(float(value), tz=timezone.utc)
        except (OverflowError, OSError, ValueError):
            return None
    text = str(value).strip()
    if not text:
        return None
    if text.isdigit():
        try:
            return datetime.fromtimestamp(float(text), tz=timezone.utc)
        except (OverflowError, OSError, ValueError):
            return None
    try:
        parsed = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        return None
    return parsed.replace(tzinfo=timezone.utc) if parsed.tzinfo is None else parsed


def canonical_json(value: Any) -> str:
    """Stable serialisation: sorted keys, no incidental whitespace.

    Content hashes and idempotency request hashes both use this, so a reordered field list is never
    mistaken for a changed graph.
    """
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class Node:
    id: str
    type: str
    title: str
    assignee: str | None = None          # Kanban profile/assignee; task nodes only
    board: str | None = None
    prompt: str | None = None
    max_automatic_retries: int = 0
    limits: dict[str, Any] = field(default_factory=dict)
    metadata: dict[str, Any] = field(default_factory=dict)
    # What a person reads about a step (1.0.0 R2). Optional, and written to the canonical JSON only when set, so a
    # plan stored before these fields existed keeps its content hash — and the key Hermes sees for its cards.
    phase: str | None = None              # the plan phase the step belongs to ("Research", "Implementation")
    summary: str | None = None            # plain language: what this step is for
    acceptance: tuple[str, ...] = ()      # checkable criteria; a worker's "done" is measured against these
    expected_result: str | None = None    # the artefact or outcome the step should leave behind

    def __post_init__(self) -> None:
        if not isinstance(self.acceptance, tuple):
            object.__setattr__(self, "acceptance", tuple(self.acceptance or ()))

    @property
    def is_task(self) -> bool:
        return self.type in TASK_NODE_TYPES

    def to_dict(self) -> dict[str, Any]:
        out: dict[str, Any] = {
            "id": self.id,
            "type": self.type,
            "title": self.title,
            "assignee": self.assignee,
            "board": self.board,
            "prompt": self.prompt,
            "max_automatic_retries": self.max_automatic_retries,
            "limits": self.limits,
            "metadata": self.metadata,
        }
        if self.phase:
            out["phase"] = self.phase
        if self.summary:
            out["summary"] = self.summary
        if self.acceptance:
            out["acceptance"] = list(self.acceptance)
        if self.expected_result:
            out["expected_result"] = self.expected_result
        return out


@dataclass(frozen=True)
class Edge:
    source: str
    target: str
    kind: str = "finish_to_start"          # finish_to_start|condition|join
    condition: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {"source": self.source, "target": self.target, "kind": self.kind,
                "condition": self.condition}


@dataclass(frozen=True)
class Graph:
    nodes: tuple[Node, ...]
    edges: tuple[Edge, ...]

    @classmethod
    def from_dict(cls, raw: dict[str, Any]) -> "Graph":
        nodes = tuple(Node(**n) for n in raw.get("nodes", []))
        edges = tuple(Edge(**e) for e in raw.get("edges", []))
        return cls(nodes=nodes, edges=edges)

    def to_dict(self) -> dict[str, Any]:
        return {"nodes": [n.to_dict() for n in self.nodes], "edges": [e.to_dict() for e in self.edges]}

    def to_json(self) -> str:
        return canonical_json(self.to_dict())

    def content_hash(self) -> str:
        return sha256(self.to_json())

    def node(self, node_id: str) -> Node | None:
        return next((n for n in self.nodes if n.id == node_id), None)

    def outgoing(self, node_id: str) -> tuple[Edge, ...]:
        return tuple(e for e in self.edges if e.source == node_id)

    def incoming(self, node_id: str) -> tuple[Edge, ...]:
        return tuple(e for e in self.edges if e.target == node_id)

    def task_ancestors(self, node_id: str) -> tuple[str, ...]:
        """The task nodes this one must wait for, walking *through* control nodes.

        `parallel`, `merge`, `barrier`, `branch`, `split` and `dependency` are graph geometry: no card is
        ever created for them. So a card whose incoming edge comes from a `merge` has no *direct* task
        parent at all, and handing Kanban an empty parent list means the card is born ready — dispatchable
        while the branches the merge joins are still running. Reading direct edges alone made the whole
        fan-out-then-join vocabulary decorative.

        The walk stops at the nearest task on each path: that task already waits for whatever precedes it,
        so naming its own parents too would describe a dependency the board enforces twice. Cycle-safe,
        because a cyclic plan is the Validator's problem to reject and not this walk's to hang on.
        """
        found: set[str] = set()
        seen: set[str] = {node_id}
        queue = [e.source for e in self.incoming(node_id)]
        while queue:
            current = queue.pop()
            if current in seen:
                continue
            seen.add(current)
            node = self.node(current)
            if node is None:
                continue
            if node.is_task:
                found.add(current)
            else:
                queue.extend(e.source for e in self.incoming(current))
        return tuple(sorted(found))


@dataclass(frozen=True)
class Honesty:
    """Every rendered fact carries how it was obtained (ARCHITECTURE.md § 2, I4).

    ``gaps`` is the honest part: what we could not determine, in plain words, with the fallback that
    was used instead.
    """

    generated_at: str
    evidence: tuple[str, ...] = ()
    gaps: tuple[str, ...] = ()
    confidence: str = "observed"           # observed|read|inferred

    def to_dict(self) -> dict[str, Any]:
        return {"generated_at": self.generated_at, "evidence": list(self.evidence),
                "gaps": list(self.gaps), "confidence": self.confidence}

    @classmethod
    def build(cls, *, evidence: tuple[str, ...] = (), gaps: tuple[str, ...] = (),
              confidence: str = "observed") -> "Honesty":
        return cls(generated_at=utc_now(), evidence=evidence, gaps=gaps, confidence=confidence)


@dataclass(frozen=True)
class Event:
    """One line of the append-only log (ARCHITECTURE.md § 6).

    A transition is an event; current state is a projection over events plus a fresh read. Reasoning
    is never stored — there is no field for it and no code path invents one.
    """

    ts: str
    source: str
    type: str
    source_ref: str | None = None
    workflow_id: str | None = None
    node_id: str | None = None
    kanban_task_id: str | None = None
    run_id: str | None = None
    board: str | None = None
    session_id: str | None = None
    profile: str | None = None
    host: str | None = None
    actor: str = "unknown"
    reason: str | None = None
    payload: dict[str, Any] = field(default_factory=dict)
    honesty: Honesty = field(default_factory=lambda: Honesty.build(confidence="inferred"))

    def to_row(self) -> tuple[Any, ...]:
        return (
            self.ts, self.source, self.source_ref, self.workflow_id, self.node_id,
            self.kanban_task_id, self.run_id, self.board, self.session_id, self.profile,
            self.host, self.type, self.actor, self.reason,
            canonical_json(self.payload), canonical_json(self.honesty.to_dict()),
        )

    @staticmethod
    def columns() -> tuple[str, ...]:
        return ("ts", "source", "source_ref", "workflow_id", "node_id", "kanban_task_id", "run_id",
                "board", "session_id", "profile", "host", "type", "actor", "reason", "payload",
                "honesty")


def event_from_row(row: Any) -> Event:
    """Rebuild an :class:`Event` from a database row (JSON columns decoded)."""
    data = {key: row[key] for key in row.keys()}
    payload = json.loads(data.get("payload") or "{}")
    honesty_raw = json.loads(data.get("honesty") or "{}")
    honesty = Honesty(
        generated_at=honesty_raw.get("generated_at", ""),
        evidence=tuple(honesty_raw.get("evidence", ())),
        gaps=tuple(honesty_raw.get("gaps", ())),
        confidence=honesty_raw.get("confidence", "inferred"),
    )
    skip = ("honesty", "payload")
    keep = {k: v for k, v in data.items() if k in Event.__dataclass_fields__ and k not in skip}
    return Event(honesty=honesty, payload=payload, **keep)
