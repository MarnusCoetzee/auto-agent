import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Plus, Trash2, Pencil } from "lucide-react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { Empty } from "@/components/ui/Empty";
import { toast } from "@/components/ui/Toast";
import { formatDate, truncate } from "@/lib/utils";

export function AgentsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const { data, isLoading } = useQuery({ queryKey: ["agents"], queryFn: api.listAgents });

  const del = useMutation({
    mutationFn: (id: string) => api.deleteAgent(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agents"] });
      toast("Agent deleted", "success");
    },
    onError: (e: Error) => toast(e.message, "error"),
  });

  const filtered = (data || []).filter((a) =>
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    a.role.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="h-full flex flex-col">
      <PageHeader
        title="Agents"
        description="Reusable AI units with prompts and model config."
        actions={
          <Link to="/agents/new" className="btn-primary">
            <Plus size={14} />
            Create Agent
          </Link>
        }
      />
      <div className="flex-1 overflow-auto p-6">
        <div className="mb-4">
          <input
            className="input max-w-sm"
            placeholder="Search agents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {isLoading ? null : !data || data.length === 0 ? (
          <Empty
            icon={<Bot size={32} />}
            title="No agents yet"
            description="Create your first agent to start building workflows."
            action={
              <Link to="/agents/new" className="btn-primary">
                Create Agent
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {filtered.map((a) => (
              <div key={a.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium">{a.name}</h3>
                    <p className="text-sm text-fg-muted mt-1 line-clamp-2">{truncate(a.role, 140)}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="pill border-border text-fg-muted font-mono">
                        {a.modelConfig.model}
                      </span>
                      <span className="pill border-border text-fg-dim">
                        T={a.modelConfig.temperature}
                      </span>
                    </div>
                    <div className="text-xs text-fg-dim mt-2">Updated {formatDate(a.updatedAt)}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-border">
                  <Link to={`/agents/${a.id}`} className="btn-secondary">
                    <Pencil size={14} />
                    Edit
                  </Link>
                  <button
                    onClick={() => {
                      if (confirm(`Delete agent "${a.name}"?`)) del.mutate(a.id);
                    }}
                    className="btn-danger ml-auto"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
