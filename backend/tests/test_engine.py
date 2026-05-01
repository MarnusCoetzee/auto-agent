"""Tests for the workflow execution engine.

Uses an in-memory SQLite DB and a fake provider so no model API calls happen.
Run with:
  cd backend && .venv/bin/python -m pytest tests/ -v
"""
from unittest.mock import patch

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import database as db_module
from app.database import Base
from app.models import Agent, Provider, Workflow, WorkflowEdge, WorkflowNode
from app.services.execution import GraphValidationError, run_workflow, validate_graph
from app.services.execution.graph import GraphEdge, GraphNode
from app.services.providers.base import ModelGenerateOutput


@pytest.fixture
def db_session(monkeypatch, tmp_path):
    db_path = tmp_path / "test.db"
    engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )
    TestSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)
    monkeypatch.setattr(db_module, "SessionLocal", TestSession)
    monkeypatch.setattr(db_module, "engine", engine)
    from app.services.execution import engine as eng_module
    monkeypatch.setattr(eng_module, "SessionLocal", TestSession)

    session = TestSession()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


def _make_basic_graph(db_session):
    p = Provider(name="t", type="openai_compatible", base_url="http://x", default_model="m")
    db_session.add(p)
    db_session.commit()
    a1 = Agent(name="A1", role="r", system_prompt="s",
               model_config_json={"provider_id": p.id, "model": "m"})
    a2 = Agent(name="A2", role="r", system_prompt="s",
               model_config_json={"provider_id": p.id, "model": "m"})
    a3 = Agent(name="A3", role="r", system_prompt="s",
               model_config_json={"provider_id": p.id, "model": "m"})
    db_session.add_all([a1, a2, a3])
    db_session.commit()

    wf = Workflow(name="WF")
    db_session.add(wf)
    db_session.flush()
    db_session.add_all([
        WorkflowNode(workflow_id=wf.id, node_key="in", type="input", label="In", position={"x": 0, "y": 0}),
        WorkflowNode(workflow_id=wf.id, node_key="a1", type="agent", label="A1", agent_id=a1.id, position={"x": 1, "y": 0}),
        WorkflowNode(workflow_id=wf.id, node_key="a2", type="agent", label="A2", agent_id=a2.id, position={"x": 1, "y": 1}),
        WorkflowNode(workflow_id=wf.id, node_key="a3", type="agent", label="A3", agent_id=a3.id, position={"x": 2, "y": 0}),
        WorkflowNode(workflow_id=wf.id, node_key="out", type="output", label="Out", position={"x": 3, "y": 0}),
    ])
    db_session.add_all([
        WorkflowEdge(workflow_id=wf.id, source_node_key="in", target_node_key="a1"),
        WorkflowEdge(workflow_id=wf.id, source_node_key="in", target_node_key="a2"),
        WorkflowEdge(workflow_id=wf.id, source_node_key="a1", target_node_key="a3"),
        WorkflowEdge(workflow_id=wf.id, source_node_key="a2", target_node_key="a3"),
        WorkflowEdge(workflow_id=wf.id, source_node_key="a3", target_node_key="out"),
    ])
    db_session.commit()
    return wf


def _fake_generate_output(content="ok"):
    return ModelGenerateOutput(content=content, raw={"id": "fake"},
                                token_usage={"promptTokens": 1, "completionTokens": 1, "totalTokens": 2})


def test_runs_diamond_workflow(db_session):
    wf = _make_basic_graph(db_session)
    with patch("app.services.execution.engine.build_provider_from_record") as bp:
        class Fake:
            def generate(self, inp):
                return _fake_generate_output(f"out:{inp.messages[0].content[:5]}")
        bp.return_value = Fake()
        run = run_workflow(db_session, wf.id, "hello")
    assert run.status == "completed", run.error
    statuses = {s.node_key: s.status for s in run.steps}
    assert statuses == {"in": "completed", "a1": "completed", "a2": "completed", "a3": "completed", "out": "completed"}


def test_run_fails_when_agent_raises(db_session):
    wf = _make_basic_graph(db_session)
    with patch("app.services.execution.engine.build_provider_from_record") as bp:
        class Fake:
            def generate(self, inp):
                raise RuntimeError("boom")
        bp.return_value = Fake()
        run = run_workflow(db_session, wf.id, "hello")
    assert run.status == "failed"
    assert "boom" in (run.error or "")
    statuses = {s.node_key: s.status for s in run.steps}
    # input completes; at least one agent fails; downstream nodes never start.
    assert statuses["in"] == "completed"
    assert "out" not in statuses


def test_validate_graph_requires_input_and_output():
    nodes = [GraphNode(key="a", type="agent", label="A", agent_id="x")]
    edges: list[GraphEdge] = []
    with pytest.raises(GraphValidationError):
        validate_graph(nodes, edges)


def test_validate_graph_detects_cycle():
    nodes = [
        GraphNode(key="in", type="input", label="In"),
        GraphNode(key="a", type="agent", label="A", agent_id="x"),
        GraphNode(key="b", type="agent", label="B", agent_id="x"),
        GraphNode(key="out", type="output", label="Out"),
    ]
    edges = [
        GraphEdge("in", "a"),
        GraphEdge("a", "b"),
        GraphEdge("b", "a"),  # cycle
        GraphEdge("a", "out"),
    ]
    with pytest.raises(GraphValidationError, match="cycle"):
        validate_graph(nodes, edges)


def test_validate_graph_rejects_agent_without_agent_id():
    nodes = [
        GraphNode(key="in", type="input", label="In"),
        GraphNode(key="a", type="agent", label="A", agent_id=None),  # missing
        GraphNode(key="out", type="output", label="Out"),
    ]
    edges = [GraphEdge("in", "a"), GraphEdge("a", "out")]
    with pytest.raises(GraphValidationError, match="no agent assigned"):
        validate_graph(nodes, edges)
