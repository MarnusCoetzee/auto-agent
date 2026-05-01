from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class WorkflowNodeIn(BaseModel):
    node_key: str = Field(..., alias="nodeKey")
    type: Literal["input", "agent", "merge", "router", "validator", "output"]
    label: str
    agent_id: str | None = Field(default=None, alias="agentId")
    config: dict[str, Any] | None = None
    position: dict[str, float]

    model_config = ConfigDict(populate_by_name=True)


class WorkflowEdgeIn(BaseModel):
    source_node_key: str = Field(..., alias="sourceNodeKey")
    target_node_key: str = Field(..., alias="targetNodeKey")

    model_config = ConfigDict(populate_by_name=True)


class WorkflowNodeOut(WorkflowNodeIn):
    id: str
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class WorkflowEdgeOut(WorkflowEdgeIn):
    id: str
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class WorkflowBase(BaseModel):
    name: str
    description: str | None = None


class WorkflowCreate(WorkflowBase):
    nodes: list[WorkflowNodeIn] = []
    edges: list[WorkflowEdgeIn] = []


class WorkflowUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    nodes: list[WorkflowNodeIn] | None = None
    edges: list[WorkflowEdgeIn] | None = None


class WorkflowSummary(WorkflowBase):
    id: str
    created_at: datetime = Field(..., alias="createdAt")
    updated_at: datetime = Field(..., alias="updatedAt")
    node_count: int = Field(0, alias="nodeCount")

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class WorkflowDetail(WorkflowBase):
    id: str
    nodes: list[WorkflowNodeOut]
    edges: list[WorkflowEdgeOut]
    created_at: datetime = Field(..., alias="createdAt")
    updated_at: datetime = Field(..., alias="updatedAt")

    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class WorkflowRunRequest(BaseModel):
    input: Any


class GenerateRequest(BaseModel):
    input_description: str = Field(..., alias="inputDescription")
    desired_output: str = Field(..., alias="desiredOutput")
    constraints: str | None = None
    provider_id: str | None = Field(default=None, alias="providerId")
    model: str | None = None

    model_config = ConfigDict(populate_by_name=True)


class GeneratedAgent(BaseModel):
    name: str
    role: str
    system_prompt: str = Field(..., alias="systemPrompt")
    model_config = ConfigDict(populate_by_name=True)


class GeneratedNode(BaseModel):
    id: str
    type: Literal["input", "agent", "merge", "router", "validator", "output"]
    label: str
    agent_name: str | None = Field(default=None, alias="agentName")
    model_config = ConfigDict(populate_by_name=True)


class GeneratedEdge(BaseModel):
    source_node_id: str = Field(..., alias="sourceNodeId")
    target_node_id: str = Field(..., alias="targetNodeId")
    model_config = ConfigDict(populate_by_name=True)


class GeneratedWorkflow(BaseModel):
    workflow_name: str = Field(..., alias="workflowName")
    workflow_description: str = Field(..., alias="workflowDescription")
    explanation: str | None = None
    agents: list[GeneratedAgent]
    nodes: list[GeneratedNode]
    edges: list[GeneratedEdge]
    model_config = ConfigDict(populate_by_name=True)
