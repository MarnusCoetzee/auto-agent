import type {
  Agent,
  GeneratedWorkflow,
  Provider,
  RunDetail,
  RunSummary,
  Template,
  WorkflowDetail,
  WorkflowSummary,
} from "@/types/api";

const BASE = "/api";

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
    ...init,
  });
  if (!res.ok) {
    let detail: unknown = undefined;
    try {
      detail = await res.json();
    } catch {
      detail = await res.text();
    }
    const message =
      typeof detail === "object" && detail !== null && "detail" in detail
        ? String((detail as { detail: unknown }).detail)
        : typeof detail === "string"
          ? detail
          : `HTTP ${res.status}`;
    throw new Error(message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  health: () => request<{ status: string }>("/health"),

  // Providers
  listProviders: () => request<Provider[]>("/providers"),
  getProvider: (id: string) => request<Provider>(`/providers/${id}`),
  createProvider: (body: {
    name: string;
    type: "openai_compatible" | "ollama";
    base_url: string;
    default_model?: string | null;
    api_key?: string | null;
  }) =>
    request<Provider>("/providers", { method: "POST", body: JSON.stringify(body) }),
  updateProvider: (id: string, body: Partial<{
    name: string;
    type: "openai_compatible" | "ollama";
    base_url: string;
    default_model: string | null;
    api_key: string | null;
  }>) =>
    request<Provider>(`/providers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteProvider: (id: string) =>
    request<void>(`/providers/${id}`, { method: "DELETE" }),
  testProvider: (id: string, model?: string) =>
    request<{ ok: boolean; message: string; model: string | null }>(
      `/providers/${id}/test`,
      { method: "POST", body: JSON.stringify({ model: model || null }) },
    ),

  // Agents
  listAgents: () => request<Agent[]>("/agents"),
  getAgent: (id: string) => request<Agent>(`/agents/${id}`),
  createAgent: (body: Omit<Agent, "id" | "createdAt" | "updatedAt">) =>
    request<Agent>("/agents", { method: "POST", body: JSON.stringify(body) }),
  updateAgent: (id: string, body: Partial<Omit<Agent, "id" | "createdAt" | "updatedAt">>) =>
    request<Agent>(`/agents/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteAgent: (id: string) =>
    request<void>(`/agents/${id}`, { method: "DELETE" }),
  testAgent: (id: string, input: unknown) =>
    request<{
      output: unknown;
      prompt: string;
      raw_model_response?: unknown;
      duration_ms?: number;
      token_usage?: Record<string, number>;
      error?: string | null;
    }>(`/agents/${id}/test`, { method: "POST", body: JSON.stringify({ input }) }),

  // Workflows
  listWorkflows: () => request<WorkflowSummary[]>("/workflows"),
  getWorkflow: (id: string) => request<WorkflowDetail>(`/workflows/${id}`),
  createWorkflow: (body: {
    name: string;
    description?: string | null;
    nodes?: WorkflowDetail["nodes"];
    edges?: WorkflowDetail["edges"];
  }) =>
    request<WorkflowDetail>("/workflows", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateWorkflow: (id: string, body: Partial<{
    name: string;
    description: string | null;
    nodes: WorkflowDetail["nodes"];
    edges: WorkflowDetail["edges"];
  }>) =>
    request<WorkflowDetail>(`/workflows/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteWorkflow: (id: string) =>
    request<void>(`/workflows/${id}`, { method: "DELETE" }),
  runWorkflow: (id: string, input: unknown) =>
    request<RunDetail>(`/workflows/${id}/run`, {
      method: "POST",
      body: JSON.stringify({ input }),
    }),
  generateWorkflow: (body: {
    inputDescription: string;
    desiredOutput: string;
    constraints?: string;
    providerId?: string;
    model?: string;
  }) =>
    request<GeneratedWorkflow>("/workflows/generate", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  // Runs
  listRuns: (workflowId?: string) => {
    const q = workflowId ? `?workflow_id=${encodeURIComponent(workflowId)}` : "";
    return request<RunSummary[]>(`/runs${q}`);
  },
  getRun: (id: string) => request<RunDetail>(`/runs/${id}`),

  // Templates
  listTemplates: () => request<Template[]>("/templates"),
  getTemplate: (id: string) => request<Template>(`/templates/${id}`),
  instantiateTemplate: (id: string, body: {
    nameOverride?: string;
    providerId: string;
    model?: string;
  }) =>
    request<WorkflowDetail>(`/templates/${id}/create-workflow`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
