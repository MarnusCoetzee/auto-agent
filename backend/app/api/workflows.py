from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.run import WorkflowRun
from app.models.workflow import Workflow, WorkflowEdge, WorkflowNode
from app.schemas.run import RunDetail
from app.schemas.workflow import (
    GenerateRequest,
    GeneratedWorkflow,
    WorkflowCreate,
    WorkflowDetail,
    WorkflowEdgeIn,
    WorkflowEdgeOut,
    WorkflowNodeIn,
    WorkflowNodeOut,
    WorkflowRunRequest,
    WorkflowSummary,
    WorkflowUpdate,
)
from app.services.architect import generate_workflow
from app.services.execution import run_workflow

router = APIRouter(prefix="/workflows", tags=["workflows"])


def _node_out(record: WorkflowNode) -> WorkflowNodeOut:
    return WorkflowNodeOut.model_validate(
        {
            "id": record.id,
            "node_key": record.node_key,
            "type": record.type,
            "label": record.label,
            "agent_id": record.agent_id,
            "config": record.config,
            "position": record.position,
        }
    )


def _edge_out(record: WorkflowEdge) -> WorkflowEdgeOut:
    return WorkflowEdgeOut.model_validate(
        {
            "id": record.id,
            "source_node_key": record.source_node_key,
            "target_node_key": record.target_node_key,
        }
    )


def _detail(record: Workflow) -> WorkflowDetail:
    return WorkflowDetail.model_validate(
        {
            "id": record.id,
            "name": record.name,
            "description": record.description,
            "nodes": [_node_out(n) for n in record.nodes],
            "edges": [_edge_out(e) for e in record.edges],
            "created_at": record.created_at,
            "updated_at": record.updated_at,
        }
    )


def _summary(record: Workflow) -> WorkflowSummary:
    return WorkflowSummary.model_validate(
        {
            "id": record.id,
            "name": record.name,
            "description": record.description,
            "created_at": record.created_at,
            "updated_at": record.updated_at,
            "node_count": len(record.nodes),
        }
    )


def _replace_graph(
    db: Session,
    workflow: Workflow,
    nodes: list[WorkflowNodeIn],
    edges: list[WorkflowEdgeIn],
) -> None:
    for n in list(workflow.nodes):
        db.delete(n)
    for e in list(workflow.edges):
        db.delete(e)
    db.flush()
    for n in nodes:
        db.add(
            WorkflowNode(
                workflow_id=workflow.id,
                node_key=n.node_key,
                type=n.type,
                label=n.label,
                agent_id=n.agent_id,
                config=n.config,
                position=n.position,
            )
        )
    for e in edges:
        db.add(
            WorkflowEdge(
                workflow_id=workflow.id,
                source_node_key=e.source_node_key,
                target_node_key=e.target_node_key,
            )
        )


@router.get("", response_model=list[WorkflowSummary])
def list_workflows(db: Session = Depends(get_db)) -> list[WorkflowSummary]:
    rows = db.query(Workflow).order_by(Workflow.updated_at.desc()).all()
    return [_summary(w) for w in rows]


@router.post("", response_model=WorkflowDetail, status_code=201)
def create_workflow(payload: WorkflowCreate, db: Session = Depends(get_db)) -> WorkflowDetail:
    workflow = Workflow(name=payload.name, description=payload.description)
    db.add(workflow)
    db.flush()
    _replace_graph(db, workflow, payload.nodes, payload.edges)
    db.commit()
    db.refresh(workflow)
    return _detail(workflow)


@router.get("/{workflow_id}", response_model=WorkflowDetail)
def get_workflow(workflow_id: str, db: Session = Depends(get_db)) -> WorkflowDetail:
    workflow = db.get(Workflow, workflow_id)
    if not workflow:
        raise HTTPException(404, "Workflow not found")
    return _detail(workflow)


@router.patch("/{workflow_id}", response_model=WorkflowDetail)
def update_workflow(
    workflow_id: str, payload: WorkflowUpdate, db: Session = Depends(get_db)
) -> WorkflowDetail:
    workflow = db.get(Workflow, workflow_id)
    if not workflow:
        raise HTTPException(404, "Workflow not found")
    if payload.name is not None:
        workflow.name = payload.name
    if payload.description is not None:
        workflow.description = payload.description
    if payload.nodes is not None or payload.edges is not None:
        nodes = payload.nodes if payload.nodes is not None else [
            WorkflowNodeIn.model_validate(
                {
                    "node_key": n.node_key,
                    "type": n.type,
                    "label": n.label,
                    "agent_id": n.agent_id,
                    "config": n.config,
                    "position": n.position,
                }
            )
            for n in workflow.nodes
        ]
        edges = payload.edges if payload.edges is not None else [
            WorkflowEdgeIn.model_validate(
                {
                    "source_node_key": e.source_node_key,
                    "target_node_key": e.target_node_key,
                }
            )
            for e in workflow.edges
        ]
        _replace_graph(db, workflow, nodes, edges)
    db.commit()
    db.refresh(workflow)
    return _detail(workflow)


@router.delete("/{workflow_id}", status_code=204)
def delete_workflow(workflow_id: str, db: Session = Depends(get_db)) -> None:
    workflow = db.get(Workflow, workflow_id)
    if not workflow:
        raise HTTPException(404, "Workflow not found")
    db.delete(workflow)
    db.commit()


@router.post("/{workflow_id}/run", response_model=RunDetail)
def run_workflow_endpoint(
    workflow_id: str, payload: WorkflowRunRequest, db: Session = Depends(get_db)
) -> RunDetail:
    workflow = db.get(Workflow, workflow_id)
    if not workflow:
        raise HTTPException(404, "Workflow not found")
    try:
        run = run_workflow(db, workflow_id, payload.input)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc

    db.refresh(run)
    return RunDetail.model_validate(
        {
            "id": run.id,
            "workflow_id": run.workflow_id,
            "status": run.status,
            "started_at": run.started_at,
            "completed_at": run.completed_at,
            "error": run.error,
            "input": run.input,
            "final_output": run.final_output,
            "steps": run.steps,
        }
    )


@router.post("/generate", response_model=GeneratedWorkflow)
def generate_workflow_endpoint(
    payload: GenerateRequest, db: Session = Depends(get_db)
) -> GeneratedWorkflow:
    try:
        return generate_workflow(
            db,
            input_description=payload.input_description,
            desired_output=payload.desired_output,
            constraints=payload.constraints,
            provider_id=payload.provider_id,
            model=payload.model,
        )
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
