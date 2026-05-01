import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Zap } from "lucide-react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { toast } from "@/components/ui/Toast";
import { prettyJson } from "@/lib/utils";

export function AgentEditPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const nav = useNavigate();
  const qc = useQueryClient();

  const providersQ = useQuery({ queryKey: ["providers"], queryFn: api.listProviders });
  const agentQ = useQuery({
    queryKey: ["agent", id],
    queryFn: () => api.getAgent(id!),
    enabled: isEdit,
  });

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [role, setRole] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPromptTemplate, setUserPromptTemplate] = useState("");
  const [providerId, setProviderId] = useState("");
  const [model, setModel] = useState("");
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState<string>("");
  const [outputSchema, setOutputSchema] = useState("");

  const [testInput, setTestInput] = useState("");
  const [testResult, setTestResult] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (agentQ.data) {
      const a = agentQ.data;
      setName(a.name);
      setDescription(a.description || "");
      setRole(a.role);
      setSystemPrompt(a.systemPrompt);
      setUserPromptTemplate(a.userPromptTemplate || "");
      setProviderId(a.modelConfig.providerId);
      setModel(a.modelConfig.model);
      setTemperature(a.modelConfig.temperature);
      setMaxTokens(a.modelConfig.maxTokens?.toString() || "");
      setOutputSchema(a.outputSchema ? JSON.stringify(a.outputSchema, null, 2) : "");
    }
  }, [agentQ.data]);

  useEffect(() => {
    if (!isEdit && !providerId && providersQ.data && providersQ.data.length > 0) {
      const p = providersQ.data[0];
      setProviderId(p.id);
      if (!model && p.default_model) setModel(p.default_model);
    }
  }, [isEdit, providersQ.data, providerId, model]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let parsedSchema: Record<string, unknown> | null = null;
      if (outputSchema.trim()) {
        try {
          parsedSchema = JSON.parse(outputSchema);
        } catch {
          throw new Error("Output schema is not valid JSON");
        }
      }
      const body = {
        name,
        description: description || null,
        role,
        systemPrompt,
        userPromptTemplate: userPromptTemplate || null,
        outputSchema: parsedSchema,
        inputSchema: null,
        modelConfig: {
          providerId,
          model,
          temperature,
          maxTokens: maxTokens ? Number(maxTokens) : null,
        },
      };
      if (isEdit && id) {
        await api.updateAgent(id, body);
      } else {
        const created = await api.createAgent(body);
        nav(`/agents/${created.id}`, { replace: true });
      }
      qc.invalidateQueries({ queryKey: ["agents"] });
      qc.invalidateQueries({ queryKey: ["agent", id] });
      toast(isEdit ? "Agent updated" : "Agent created", "success");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  const onTest = async () => {
    if (!isEdit || !id) {
      toast("Save the agent first", "error");
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      let input: unknown = testInput;
      try { input = JSON.parse(testInput); } catch { /* keep as string */ }
      const r = await api.testAgent(id, input);
      setTestResult(prettyJson(r));
    } catch (err) {
      setTestResult(`Error: ${(err as Error).message}`);
    } finally {
      setTesting(false);
    }
  };

  const noProviders = (providersQ.data?.length ?? 0) === 0;

  return (
    <div className="h-full flex flex-col">
      <PageHeader
        title={isEdit ? "Edit Agent" : "New Agent"}
        actions={
          <button onClick={() => nav("/agents")} className="btn-ghost">
            <ArrowLeft size={14} />
            Back
          </button>
        }
      />
      <div className="flex-1 overflow-auto">
        {noProviders && (
          <div className="mx-6 mt-6 card border-warn/40 bg-warn/5 px-4 py-3 text-sm">
            You have no providers configured. <a href="/providers" className="underline">Add one</a> before saving.
          </div>
        )}
        <form onSubmit={onSubmit} className="grid grid-cols-3 gap-6 p-6">
          <div className="col-span-2 space-y-4">
            <div className="card p-4 space-y-3">
              <h3 className="text-xs uppercase tracking-wider text-fg-muted">Identity</h3>
              <div>
                <label className="label">Name</label>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="label">Description</label>
                <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div>
                <label className="label">Role</label>
                <textarea
                  className="textarea min-h-[80px]"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  required
                  placeholder="One-sentence description of what this agent does."
                />
              </div>
            </div>

            <div className="card p-4 space-y-3">
              <h3 className="text-xs uppercase tracking-wider text-fg-muted">Prompts</h3>
              <div>
                <label className="label">System Prompt</label>
                <textarea
                  className="textarea"
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">User Prompt Template <span className="text-fg-dim normal-case">(optional)</span></label>
                <textarea
                  className="textarea"
                  value={userPromptTemplate}
                  onChange={(e) => setUserPromptTemplate(e.target.value)}
                  placeholder="Defaults to: 'Complete your role using the available context.'"
                />
              </div>
            </div>

            <div className="card p-4 space-y-3">
              <h3 className="text-xs uppercase tracking-wider text-fg-muted">Output Schema (optional)</h3>
              <p className="text-xs text-fg-dim">
                If set, the agent is instructed to return JSON matching this schema, and output is parsed.
              </p>
              <textarea
                className="textarea"
                value={outputSchema}
                onChange={(e) => setOutputSchema(e.target.value)}
                placeholder='{ "type": "object", "properties": {} }'
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="card p-4 space-y-3">
              <h3 className="text-xs uppercase tracking-wider text-fg-muted">Model</h3>
              <div>
                <label className="label">Provider</label>
                <select
                  className="input"
                  value={providerId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setProviderId(id);
                    const p = providersQ.data?.find((x) => x.id === id);
                    if (p?.default_model && !model) setModel(p.default_model);
                  }}
                  required
                >
                  <option value="" disabled>Select…</option>
                  {providersQ.data?.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Model</label>
                <input className="input font-mono" value={model} onChange={(e) => setModel(e.target.value)} required />
              </div>
              <div>
                <label className="label">Temperature: {temperature.toFixed(2)}</label>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  className="w-full"
                  value={temperature}
                  onChange={(e) => setTemperature(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="label">Max Tokens (optional)</label>
                <input className="input" value={maxTokens} onChange={(e) => setMaxTokens(e.target.value)} placeholder="e.g. 2000" />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button type="submit" disabled={saving || noProviders} className="btn-primary">
                {saving ? "Saving..." : isEdit ? "Save Changes" : "Create Agent"}
              </button>
            </div>

            {isEdit && (
              <div className="card p-4 space-y-3">
                <h3 className="text-xs uppercase tracking-wider text-fg-muted">Test</h3>
                <textarea
                  className="textarea min-h-[100px]"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  placeholder="Sample input (text or JSON)..."
                />
                <button type="button" onClick={onTest} disabled={testing} className="btn-secondary w-full">
                  <Zap size={14} />
                  {testing ? "Running..." : "Run Test"}
                </button>
                {testResult && (
                  <pre className="text-xs font-mono bg-bg p-2 rounded border border-border max-h-72 overflow-auto whitespace-pre-wrap">
                    {testResult}
                  </pre>
                )}
              </div>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
