import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { Empty } from "@/components/ui/Empty";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import type { Template } from "@/types/api";

export function TemplatesPage() {
  const { data, isLoading } = useQuery({ queryKey: ["templates"], queryFn: api.listTemplates });
  const [selected, setSelected] = useState<Template | null>(null);

  return (
    <div className="h-full flex flex-col">
      <PageHeader
        title="Templates"
        description="Starter workflows. Pick a provider/model and instantiate."
      />
      <div className="flex-1 overflow-auto p-6">
        {isLoading ? null : !data || data.length === 0 ? (
          <Empty title="No templates available" icon={<Sparkles size={32} />} />
        ) : (
          <div className="grid grid-cols-3 gap-4">
            {data.map((t) => (
              <div key={t.id} className="card p-4 flex flex-col">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles size={14} className="text-accent" />
                  {t.category && <span className="text-xs text-fg-dim uppercase tracking-wider">{t.category}</span>}
                </div>
                <h3 className="font-medium">{t.name}</h3>
                <p className="text-sm text-fg-muted mt-1 flex-1">{t.description}</p>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                  <span className="text-xs text-fg-dim">
                    {t.workflowDefinition.agents.length} agents · {t.workflowDefinition.nodes.length} nodes
                  </span>
                  <button onClick={() => setSelected(t)} className="btn-primary">
                    Use Template
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <InstantiateModal
        template={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

function InstantiateModal({ template, onClose }: { template: Template | null; onClose: () => void }) {
  const nav = useNavigate();
  const providersQ = useQuery({ queryKey: ["providers"], queryFn: api.listProviders });
  const [providerId, setProviderId] = useState("");
  const [model, setModel] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  if (!template) return null;
  const noProviders = (providersQ.data?.length ?? 0) === 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const wf = await api.instantiateTemplate(template.id, {
        nameOverride: name || undefined,
        providerId,
        model: model || undefined,
      });
      toast("Workflow created from template", "success");
      nav(`/workflows/${wf.id}`);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!template} onClose={onClose} title={`Use Template: ${template.name}`}>
      {noProviders ? (
        <div className="text-sm text-fg-muted">
          You need at least one provider. <a href="/providers" className="underline">Add a provider</a> first.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label">Workflow Name (optional)</label>
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={template.name}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Provider</label>
              <select
                className="input"
                value={providerId}
                onChange={(e) => {
                  setProviderId(e.target.value);
                  const p = providersQ.data?.find((x) => x.id === e.target.value);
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
              <input className="input font-mono" value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. gpt-4o-mini" />
            </div>
          </div>
          <p className="text-xs text-fg-dim">
            All {template.workflowDefinition.agents.length} agents will be created with this provider/model.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? "Creating..." : "Create Workflow"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
