"""Graph validation and topological ordering for workflow execution.

Pure functions; no DB or model dependencies. Operates on lightweight dataclasses
so the engine can be unit tested independently of SQLAlchemy.
"""
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Any


@dataclass
class GraphNode:
    key: str
    type: str
    label: str
    agent_id: str | None = None
    config: dict[str, Any] | None = None


@dataclass
class GraphEdge:
    source: str
    target: str


class GraphValidationError(ValueError):
    pass


def validate_graph(nodes: list[GraphNode], edges: list[GraphEdge]) -> None:
    if not nodes:
        raise GraphValidationError("Workflow has no nodes")

    keys = {n.key for n in nodes}
    if len(keys) != len(nodes):
        raise GraphValidationError("Duplicate node keys")

    inputs = [n for n in nodes if n.type == "input"]
    outputs = [n for n in nodes if n.type == "output"]
    if len(inputs) != 1:
        raise GraphValidationError("Workflow must have exactly one input node")
    if len(outputs) != 1:
        raise GraphValidationError("Workflow must have exactly one output node")

    for e in edges:
        if e.source not in keys:
            raise GraphValidationError(f"Edge references unknown source: {e.source}")
        if e.target not in keys:
            raise GraphValidationError(f"Edge references unknown target: {e.target}")

    incoming: dict[str, list[str]] = defaultdict(list)
    outgoing: dict[str, list[str]] = defaultdict(list)
    for e in edges:
        incoming[e.target].append(e.source)
        outgoing[e.source].append(e.target)

    for n in nodes:
        if n.type == "input" and incoming[n.key]:
            raise GraphValidationError(f"Input node '{n.key}' must not have incoming edges")
        if n.type == "output" and outgoing[n.key]:
            raise GraphValidationError(f"Output node '{n.key}' must not have outgoing edges")
        if n.type == "agent":
            if not incoming[n.key]:
                raise GraphValidationError(f"Agent node '{n.label}' has no incoming edge")
            if not outgoing[n.key]:
                raise GraphValidationError(f"Agent node '{n.label}' has no outgoing edge")
            if not n.agent_id:
                raise GraphValidationError(f"Agent node '{n.label}' has no agent assigned")

    # Detect cycles via Kahn's algorithm.
    indeg = {n.key: len(incoming[n.key]) for n in nodes}
    queue: deque[str] = deque(k for k, d in indeg.items() if d == 0)
    visited = 0
    while queue:
        k = queue.popleft()
        visited += 1
        for nxt in outgoing[k]:
            indeg[nxt] -= 1
            if indeg[nxt] == 0:
                queue.append(nxt)
    if visited != len(nodes):
        raise GraphValidationError("Graph contains a cycle")


def topological_levels(
    nodes: list[GraphNode], edges: list[GraphEdge]
) -> list[list[GraphNode]]:
    """Return nodes grouped by execution level (Kahn's algorithm).

    Nodes within the same level have no inter-dependencies and can run in parallel.
    """
    by_key = {n.key: n for n in nodes}
    incoming: dict[str, list[str]] = defaultdict(list)
    outgoing: dict[str, list[str]] = defaultdict(list)
    for e in edges:
        incoming[e.target].append(e.source)
        outgoing[e.source].append(e.target)

    indeg = {n.key: len(incoming[n.key]) for n in nodes}
    levels: list[list[GraphNode]] = []
    current = [k for k, d in indeg.items() if d == 0]
    while current:
        levels.append([by_key[k] for k in current])
        next_level: list[str] = []
        for k in current:
            for nxt in outgoing[k]:
                indeg[nxt] -= 1
                if indeg[nxt] == 0:
                    next_level.append(nxt)
        current = next_level
    return levels


def parents_map(edges: list[GraphEdge]) -> dict[str, list[str]]:
    parents: dict[str, list[str]] = defaultdict(list)
    for e in edges:
        parents[e.target].append(e.source)
    return dict(parents)
