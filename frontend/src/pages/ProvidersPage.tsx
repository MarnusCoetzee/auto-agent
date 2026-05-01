import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plug, Plus, Trash2, Zap } from "lucide-react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { Empty } from "@/components/ui/Empty";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import type { Provider } from "@/types/api";
import { formatDate } from "@/lib/utils";

const PRESETS = [
  { name: "OpenAI", base_url: "https://api.openai.com/v1", default_model: "gpt-4o-mini" },
  { name: "OpenRouter", base_url: "https://openrouter.ai/api/v1", default_model: "openai/gpt-4o-mini" },
  { name: "DeepSeek", base_url: "https://api.deepseek.com/v1", default_model: "deepseek-chat" },
  { name: "MiniMax M2.7", base_url: "https://api.minimax.io/v1", default_model: "MiniMax-M2.7" },
  { name: "Ollama (local)", base_url: "http://localhost:11434/v1", default_model: "llama3.1" },
];

export function ProvidersPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["providers"], queryFn: api.listProviders });
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Provider | null>(null);

  const del = useMutation({
    mutationFn: (id: string) => api.deleteProvider(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["providers"] });
      toast("Provider deleted", "success");
    },
    onError: (e: Error) => toast(e.message, "error"),
  });

  return (
    <div className="h-full flex flex-col">
      <PageHeader
        title="Providers"
        description="OpenAI-compatible model providers. Keys stored locally."
        actions={
          <button onClick={() => setShowCreate(true)} className="btn-primary">
            <Plus size={14} />
            Add Provider
          </button>
        }
      />
      <div className="flex-1 overflow-auto p-6">
        {isLoading ? null : !data || data.length === 0 ? (
          <Empty
            icon={<Plug size={32} />}
            title="No providers yet"
            description="Add an OpenAI-compatible provider to start running agents."
            action={
              <button onClick={() => setShowCreate(true)} className="btn-primary">
                Add Provider
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {data.map((p) => (
              <ProviderCard
                key={p.id}
                provider={p}
                onEdit={() => setEditing(p)}
                onDelete={() => {
                  if (confirm(`Delete provider "${p.name}"?`)) del.mutate(p.id);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <ProviderFormModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onSaved={() => {
          setShowCreate(false);
          qc.invalidateQueries({ queryKey: ["providers"] });
        }}
      />
      <ProviderFormModal
        open={!!editing}
        provider={editing || undefined}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          qc.invalidateQueries({ queryKey: ["providers"] });
        }}
      />
    </div>
  );
}

function ProviderCard({
  provider,
  onEdit,
  onDelete,
}: {
  provider: Provider;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [testing, setTesting] = useState(false);
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <h3 className="font-medium">{provider.name}</h3>
          <div className="text-xs font-mono text-fg-muted truncate mt-0.5">{provider.base_url}</div>
          <div className="flex items-center gap-2 mt-2">
            <span className="pill border-border text-fg-muted">{provider.type}</span>
            {provider.default_model && (
              <span className="pill border-border text-fg-muted">{provider.default_model}</span>
            )}
            {provider.has_api_key && (
              <span className="pill border-accent/40 text-accent">key set</span>
            )}
          </div>
          <div className="text-xs text-fg-dim mt-2">Updated {formatDate(provider.updated_at)}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border">
        <button
          className="btn-secondary"
          disabled={testing}
          onClick={async () => {
            setTesting(true);
            try {
              const r = await api.testProvider(provider.id);
              toast(r.ok ? `OK: ${r.message}` : `Failed: ${r.message}`, r.ok ? "success" : "error");
            } catch (e) {
              toast((e as Error).message, "error");
            } finally {
              setTesting(false);
            }
          }}
        >
          <Zap size={14} />
          {testing ? "Testing..." : "Test"}
        </button>
        <button onClick={onEdit} className="btn-secondary">Edit</button>
        <button onClick={onDelete} className="btn-danger ml-auto">
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}

function ProviderFormModal({
  open,
  onClose,
  onSaved,
  provider,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  provider?: Provider;
}) {
  const isEdit = !!provider;
  const [name, setName] = useState(provider?.name || "");
  const [type, setType] = useState<"openai_compatible" | "ollama">(provider?.type || "openai_compatible");
  const [baseUrl, setBaseUrl] = useState(provider?.base_url || "");
  const [defaultModel, setDefaultModel] = useState(provider?.default_model || "");
  const [apiKey, setApiKey] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && provider) {
      setName(provider.name);
      setType(provider.type);
      setBaseUrl(provider.base_url);
      setDefaultModel(provider.default_model || "");
      setApiKey("");
    }
  }, [open, provider]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isEdit && provider) {
        await api.updateProvider(provider.id, {
          name,
          type,
          base_url: baseUrl,
          default_model: defaultModel || null,
          ...(apiKey ? { api_key: apiKey } : {}),
        });
      } else {
        await api.createProvider({
          name,
          type,
          base_url: baseUrl,
          default_model: defaultModel || null,
          api_key: apiKey || null,
        });
      }
      toast(isEdit ? "Provider updated" : "Provider created", "success");
      // Reset state
      setName(""); setBaseUrl(""); setDefaultModel(""); setApiKey("");
      onSaved();
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? "Edit Provider" : "Add Provider"}>
      <form onSubmit={onSubmit} className="space-y-3">
        {!isEdit && (
          <div>
            <label className="label">Quick fill</label>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  className="btn-ghost text-xs h-7 px-2"
                  onClick={() => {
                    setName(p.name);
                    setBaseUrl(p.base_url);
                    setDefaultModel(p.default_model);
                    setType(p.name.startsWith("Ollama") ? "ollama" : "openai_compatible");
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <label className="label">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Type</label>
            <select className="input" value={type} onChange={(e) => setType(e.target.value as "openai_compatible" | "ollama")}>
              <option value="openai_compatible">openai_compatible</option>
              <option value="ollama">ollama</option>
            </select>
          </div>
          <div>
            <label className="label">Default Model</label>
            <input
              className="input"
              value={defaultModel}
              onChange={(e) => setDefaultModel(e.target.value)}
              placeholder="gpt-4o-mini"
            />
          </div>
        </div>
        <div>
          <label className="label">Base URL</label>
          <input className="input font-mono" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} required />
        </div>
        <div>
          <label className="label">
            API Key {isEdit && <span className="text-fg-dim normal-case">(leave empty to keep current)</span>}
          </label>
          <input
            type="password"
            className="input font-mono"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={isEdit ? "••••••••" : "sk-..."}
          />
          <p className="text-xs text-fg-dim mt-1">
            Stored locally and obfuscated. Never sent anywhere except to the provider's API.
          </p>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary">
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
