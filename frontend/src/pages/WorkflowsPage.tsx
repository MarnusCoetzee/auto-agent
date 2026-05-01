import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Sparkles, Trash2, Workflow as WorkflowIcon } from "lucide-react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { Empty } from "@/components/ui/Empty";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/utils";

export function WorkflowsPage() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ["workflows"], queryFn: api.listWorkflows });
  const [showCreate, setShowCreate] = useState(false);

  const del = useMutation({
    mutationFn: (id: string) => api.deleteWorkflow(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["workflows"] });
      toast("Workflow deleted", "success");
    },
    onError: (e: Error) => toast(e.message, "error"),
  });

  return (
    <div className="h-full flex flex-col">
      <PageHeader
        title="Workflows"
        description="Visual graphs of agents."
        actions={
          <>
            <Link to="/workflows/generate" className="btn-secondary">
              <Sparkles size={14} />
              Generate with AI
            </Link>
            <button onClick={() => setShowCreate(true)} className="btn-primary">
              <Plus size={14} />
              New Workflow
            </button>
          </>
        }
      />
      <div className="flex-1 overflow-auto p-6">
        {isLoading ? null : !data || data.length === 0 ? (
          <Empty
            icon={<WorkflowIcon size={32} />}
            title="No workflows yet"
            description="Create one manually, instantiate from a template, or generate with AI."
            action={
              <div className="flex gap-2">
                <Link to="/templates" className="btn-secondary">
                  Browse templates
                </Link>
                <button onClick={() => setShowCreate(true)} className="btn-primary">
                  Create workflow
                </button>
              </div>
            }
          />
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-bg-elev">
                <tr className="text-left text-xs uppercase tracking-wider text-fg-muted">
                  <th className="px-4 py-2.5 font-medium">Name</th>
                  <th className="px-4 py-2.5 font-medium">Nodes</th>
                  <th className="px-4 py-2.5 font-medium">Updated</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.map((w) => (
                  <tr key={w.id} className="hover:bg-bg-elev">
                    <td className="px-4 py-2.5">
                      <Link to={`/workflows/${w.id}`} className="font-medium hover:text-accent">
                        {w.name}
                      </Link>
                      {w.description && (
                        <div className="text-xs text-fg-muted line-clamp-1 mt-0.5">{w.description}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-fg-muted">{w.nodeCount}</td>
                    <td className="px-4 py-2.5 text-fg-muted">{formatDate(w.updatedAt)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => {
                          if (confirm(`Delete workflow "${w.name}"?`)) del.mutate(w.id);
                        }}
                        className="btn-ghost text-danger h-7 px-2"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CreateWorkflowModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(id) => {
          setShowCreate(false);
          qc.invalidateQueries({ queryKey: ["workflows"] });
          nav(`/workflows/${id}`);
        }}
      />
    </div>
  );
}

function CreateWorkflowModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const wf = await api.createWorkflow({
        name,
        description: description || null,
        nodes: [
          {
            nodeKey: "input",
            type: "input",
            label: "Input",
            position: { x: 0, y: 0 },
          },
          {
            nodeKey: "output",
            type: "output",
            label: "Output",
            position: { x: 600, y: 0 },
          },
        ],
        edges: [],
      });
      onCreated(wf.id);
      setName(""); setDescription("");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="New Workflow">
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="label">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label className="label">Description (optional)</label>
          <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button type="submit" disabled={busy} className="btn-primary">
            {busy ? "Creating..." : "Create"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
