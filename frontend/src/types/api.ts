export type ProviderType = "openai_compatible" | "ollama";

export interface Provider {
  id: string;
  name: string;
  type: ProviderType;
  base_url: string;
  default_model: string | null;
  has_api_key: boolean;
  created_at: string;
  updated_at: string;
}

export interface ModelConfig {
  providerId: string;
  model: string;
  temperature: number;
  maxTokens?: number | null;
}

export interface Agent {
  id: string;
  name: string;
  description?: string | null;
  role: string;
  systemPrompt: string;
  userPromptTemplate?: string | null;
  inputSchema?: Record<string, unknown> | null;
  outputSchema?: Record<string, unknown> | null;
  modelConfig: ModelConfig;
  createdAt: string;
  updatedAt: string;
}

export type NodeType = "input" | "agent" | "merge" | "router" | "validator" | "output";

export interface WorkflowNode {
  id?: string;
  nodeKey: string;
  type: NodeType;
  label: string;
  agentId?: string | null;
  config?: Record<string, unknown> | null;
  position: { x: number; y: number };
}

export interface WorkflowEdge {
  id?: string;
  sourceNodeKey: string;
  targetNodeKey: string;
}

export interface WorkflowSummary {
  id: string;
  name: string;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
  nodeCount: number;
}

export interface WorkflowDetail {
  id: string;
  name: string;
  description?: string | null;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  createdAt: string;
  updatedAt: string;
}

export type RunStatus = "pending" | "running" | "completed" | "failed";
export type StepStatus = "pending" | "running" | "completed" | "failed" | "skipped";

export interface RunStep {
  id: string;
  runId: string;
  nodeKey: string;
  status: StepStatus;
  input?: unknown;
  prompt?: string | null;
  output?: unknown;
  rawModelResponse?: unknown;
  providerId?: string | null;
  model?: string | null;
  tokenUsage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  } | null;
  durationMs?: number | null;
  error?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
}

export interface RunSummary {
  id: string;
  workflowId: string;
  status: RunStatus;
  startedAt: string;
  completedAt?: string | null;
  error?: string | null;
}

export interface RunDetail extends RunSummary {
  input?: unknown;
  finalOutput?: unknown;
  steps: RunStep[];
}

export interface Template {
  id: string;
  name: string;
  description?: string | null;
  category?: string | null;
  workflowDefinition: {
    agents: Array<{ name: string; role: string; system_prompt: string }>;
    nodes: Array<{
      id: string;
      type: NodeType;
      label: string;
      agent_name?: string | null;
      position: { x: number; y: number };
    }>;
    edges: Array<{ source_node_id: string; target_node_id: string }>;
  };
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedAgent {
  name: string;
  role: string;
  systemPrompt: string;
}

export interface GeneratedNode {
  id: string;
  type: NodeType;
  label: string;
  agentName?: string | null;
}

export interface GeneratedEdge {
  sourceNodeId: string;
  targetNodeId: string;
}

export interface GeneratedWorkflow {
  workflowName: string;
  workflowDescription: string;
  explanation?: string;
  agents: GeneratedAgent[];
  nodes: GeneratedNode[];
  edges: GeneratedEdge[];
}
