import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, RefreshCw, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { toast } from "@/components/ui/Toast";
import type { GeneratedWorkflow } from "@/types/api";

export function GenerateWorkflowPage() {
  const nav = useNavigate();
  const providersQ = useQuery({ queryKey: ["providers"], queryFn: api.listProviders });

  const [inputDesc, setInputDesc] = useState(
    "A campaign brief for a short-term insurance product targeting young South African professionals.",
  );
  const [desiredOutput, setDesiredOutput] = useState(
    "A complete marketing campaign pack with audience insights, messaging pillars, email copy, Facebook ads, SMS copy, and compliance review.",
  );
  const [constraints, setConstraints] = useState("Tone should be trustworthy and not fear-based.");
  const [providerId, setProviderId] = useState("");
  const [model, setModel] = useState("");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<GeneratedWorkflow | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!providerId && providersQ.data && providersQ.data[0]) {
      setProviderId(providersQ.data[0].id);
      if (!model && providersQ.data[0].default_model) setModel(providersQ.data[0].default_model);
    }
  }, [providersQ.data, providerId, model]);

  const generate = async () => {
    setGenerating(true);
    setResult(null);
    try {
      const r = await api.generateWorkflow({
        inputDescription: inputDesc,
        desiredOutput,
        constraints: constraints || undefined,
        providerId: providerId || undefined,
        model: model || undefined,
      });
      setResult(r);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setGenerating(false);
    }
  };

  const createWorkflow = async () => {
    if (!result || !providerId) return;
    setCreating(true);
    try {
      // Create the agents first (each gets the chosen provider/model).
      const agentIdByName = new Map<string, string>();
      for (const a of result.agents) {
        const created = await api.createAgent({
          name: a.name,
          description: null,
          role: a.role,
          systemPrompt: a.systemPrompt,
          userPromptTemplate: null,
          inputSchema: null,
          outputSchema: null,
          modelConfig: {
            providerId,
            model: model || providersQ.data?.find((p) => p.id === providerId)?.default_model || "",
            temperature: 0.7,
          },
        });
        agentIdByName.set(a.name, created.id);
      }

      // Auto-layout nodes by topological depth.
      const positions = layoutNodes(result.nodes, result.edges);
      const wf = await api.createWorkflow({
        name: result.workflowName,
        description: result.workflowDescription,
        nodes: result.nodes.map((n) => ({
          nodeKey: n.id,
          type: n.type,
          label: n.label,
          agentId: n.agentName ? agentIdByName.get(n.agentName) || null : null,
          position: positions.get(n.id) || { x: 0, y: 0 },
        })),
        edges: result.edges.map((e) => ({
          sourceNodeKey: e.sourceNodeId,
          targetNodeKey: e.targetNodeId,
        })),
      });
      toast("Workflow created", "success");
      nav(`/workflows/${wf.id}`);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setCreating(false);
    }
  };

  const noProviders = (providersQ.data?.length ?? 0) === 0;

  return (
    <div className="h-full flex flex-col">
      <PageHeader
        title="Generate Workflow with AI"
        description="Describe what you have and what you want. We'll propose the agents and graph."
        actions={
          <button onClick={() => nav("/workflows")} className="btn-ghost">
            <ArrowLeft size={14} />
            Back
          </button>
        }
      />
      <div className="flex-1 overflow-auto p-6">
        <div className="grid grid-cols-2 gap-6">
          <div className="space-y-4">
            {noProviders && (
              <div className="card border-warn/40 bg-warn/5 px-4 py-3 text-sm">
                Add a <a href="/providers" className="underline">provider</a> first — the AI architect needs a model to call.
              </div>
            )}
            <div className="card p-4 space-y-3">
              <div>
                <label className="label">Input Description</label>
                <textarea
                  className="textarea min-h-[120px]"
                  value={inputDesc}
                  onChange={(e) => setInputDesc(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Desired Output</label>
                <textarea
                  className="textarea min-h-[120px]"
                  value={desiredOutput}
                  onChange={(e) => setDesiredOutput(e.target.value)}
                />
              </div>
              <div>
                <label className="label">Constraints (optional)</label>
                <textarea
                  className="textarea min-h-[80px]"
                  value={constraints}
                  onChange={(e) => setConstraints(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Architect Provider</label>
                  <select
                    className="input"
                    value={providerId}
                    onChange={(e) => {
                      setProviderId(e.target.value);
                      const p = providersQ.data?.find((x) => x.id === e.target.value);
                      if (p?.default_model) setModel(p.default_model);
                    }}
                  >
                    <option value="" disabled>Select…</option>
                    {providersQ.data?.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Architect Model</label>
                  <input
                    className="input font-mono"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="gpt-4o-mini"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button onClick={generate} disabled={generating || noProviders} className="btn-primary flex-1">
                  <Sparkles size={14} />
                  {generating ? "Designing…" : result ? "Regenerate" : "Generate"}
                </button>
                {result && (
                  <button onClick={generate} disabled={generating} className="btn-secondary">
                    <RefreshCw size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {!result && !generating && (
              <div className="card p-8 text-center text-fg-muted">
                <Sparkles className="mx-auto mb-2 text-fg-dim" size={32} />
                <div className="text-sm">Your generated workflow will appear here.</div>
              </div>
            )}
            {generating && (
              <div className="card p-8 text-center text-fg-muted">
                <div className="text-sm">Designing workflow…</div>
              </div>
            )}
            {result && (
              <>
                <div className="card p-4">
                  <h3 className="font-semibold">{result.workflowName}</h3>
                  <p className="text-sm text-fg-muted mt-1">{result.workflowDescription}</p>
                  {result.explanation && (
                    <p className="text-sm text-fg-muted mt-2 border-t border-border pt-2">
                      <span className="text-fg-dim text-xs uppercase tracking-wider">Why: </span>
                      {result.explanation}
                    </p>
                  )}
                </div>

                <div className="card overflow-hidden">
                  <div className="px-4 py-2 border-b border-border text-xs uppercase tracking-wider text-fg-muted">
                    Agents ({result.agents.length})
                  </div>
                  <ul className="divide-y divide-border max-h-72 overflow-auto">
                    {result.agents.map((a) => (
                      <li key={a.name} className="px-4 py-3">
                        <div className="font-medium text-sm">{a.name}</div>
                        <div className="text-xs text-fg-muted mt-0.5">{a.role}</div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="card overflow-hidden">
                  <div className="px-4 py-2 border-b border-border text-xs uppercase tracking-wider text-fg-muted">
                    Graph ({result.nodes.length} nodes, {result.edges.length} edges)
                  </div>
                  <ul className="divide-y divide-border max-h-60 overflow-auto text-xs font-mono">
                    {result.edges.map((e, i) => (
                      <li key={i} className="px-4 py-1.5">
                        {e.sourceNodeId} → {e.targetNodeId}
                      </li>
                    ))}
                  </ul>
                </div>

                <button onClick={createWorkflow} disabled={creating} className="btn-primary w-full">
                  {creating ? "Creating…" : "Approve & Create Workflow"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Lay nodes out by topological level — simple grid layout for the auto-generated graph.
function layoutNodes(
  nodes: GeneratedWorkflow["nodes"],
  edges: GeneratedWorkflow["edges"],
): Map<string, { x: number; y: number }> {
  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  for (const n of nodes) {
    incoming.set(n.id, []);
    outgoing.set(n.id, []);
  }
  for (const e of edges) {
    incoming.get(e.targetNodeId)?.push(e.sourceNodeId);
    outgoing.get(e.sourceNodeId)?.push(e.targetNodeId);
  }
  const indeg = new Map<string, number>();
  for (const n of nodes) indeg.set(n.id, incoming.get(n.id)!.length);

  const levels: string[][] = [];
  let frontier = nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id);
  while (frontier.length) {
    levels.push(frontier);
    const next: string[] = [];
    for (const k of frontier) {
      for (const t of outgoing.get(k) || []) {
        indeg.set(t, indeg.get(t)! - 1);
        if (indeg.get(t) === 0) next.push(t);
      }
    }
    frontier = next;
  }

  const positions = new Map<string, { x: number; y: number }>();
  const colWidth = 280;
  const rowHeight = 130;
  levels.forEach((ids, col) => {
    ids.forEach((id, idx) => {
      positions.set(id, {
        x: col * colWidth,
        y: idx * rowHeight - ((ids.length - 1) * rowHeight) / 2,
      });
    });
  });
  return positions;
}
