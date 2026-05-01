import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatDate } from "@/lib/utils";
import { Bot, Plug, Sparkles, Workflow as WorkflowIcon } from "lucide-react";

export function DashboardPage() {
  const workflowsQ = useQuery({ queryKey: ["workflows"], queryFn: api.listWorkflows });
  const agentsQ = useQuery({ queryKey: ["agents"], queryFn: api.listAgents });
  const runsQ = useQuery({ queryKey: ["runs"], queryFn: () => api.listRuns() });
  const providersQ = useQuery({ queryKey: ["providers"], queryFn: api.listProviders });

  const recentRuns = (runsQ.data || []).slice(0, 5);
  const recentWorkflows = (workflowsQ.data || []).slice(0, 5);
  const failedRuns = (runsQ.data || []).filter((r) => r.status === "failed").slice(0, 5);

  return (
    <div className="h-full flex flex-col">
      <PageHeader
        title="Dashboard"
        description="Overview of your local agent studio."
      />
      <div className="flex-1 overflow-auto p-6 space-y-6">
        <div className="grid grid-cols-4 gap-4">
          <Stat label="Workflows" value={workflowsQ.data?.length ?? 0} icon={<WorkflowIcon size={16} />} />
          <Stat label="Agents" value={agentsQ.data?.length ?? 0} icon={<Bot size={16} />} />
          <Stat label="Providers" value={providersQ.data?.length ?? 0} icon={<Plug size={16} />} />
          <Stat label="Runs" value={runsQ.data?.length ?? 0} icon={<Sparkles size={16} />} />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <Link to="/agents/new" className="card p-4 hover:bg-bg-elev transition-colors">
            <div className="flex items-center gap-2 mb-1">
              <Bot size={16} className="text-accent" />
              <h3 className="font-medium">Create Agent</h3>
            </div>
            <p className="text-sm text-fg-muted">Define a reusable AI agent with prompts and model config.</p>
          </Link>
          <Link to="/workflows" className="card p-4 hover:bg-bg-elev transition-colors">
            <div className="flex items-center gap-2 mb-1">
              <WorkflowIcon size={16} className="text-accent" />
              <h3 className="font-medium">Build Workflow</h3>
            </div>
            <p className="text-sm text-fg-muted">Drag agents onto a canvas and connect them.</p>
          </Link>
          <Link to="/workflows/generate" className="card p-4 hover:bg-bg-elev transition-colors">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles size={16} className="text-accent" />
              <h3 className="font-medium">Generate with AI</h3>
            </div>
            <p className="text-sm text-fg-muted">Describe input + desired output. Let AI propose a workflow.</p>
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Card title="Recent Workflows">
            {recentWorkflows.length === 0 ? (
              <Empty>No workflows yet.</Empty>
            ) : (
              <ul className="divide-y divide-border">
                {recentWorkflows.map((w) => (
                  <li key={w.id}>
                    <Link
                      to={`/workflows/${w.id}`}
                      className="flex justify-between items-center px-4 py-2.5 hover:bg-bg-elev"
                    >
                      <div>
                        <div className="text-sm font-medium">{w.name}</div>
                        <div className="text-xs text-fg-dim">
                          {w.nodeCount} nodes · {formatDate(w.updatedAt)}
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Recent Runs">
            {recentRuns.length === 0 ? (
              <Empty>No runs yet.</Empty>
            ) : (
              <ul className="divide-y divide-border">
                {recentRuns.map((r) => (
                  <li key={r.id}>
                    <Link
                      to={`/runs/${r.id}`}
                      className="flex justify-between items-center px-4 py-2.5 hover:bg-bg-elev"
                    >
                      <div>
                        <div className="text-sm font-medium">Run {r.id.slice(0, 8)}</div>
                        <div className="text-xs text-fg-dim">{formatDate(r.startedAt)}</div>
                      </div>
                      <StatusPill status={r.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {failedRuns.length > 0 && (
          <Card title="Recent Failures">
            <ul className="divide-y divide-border">
              {failedRuns.map((r) => (
                <li key={r.id}>
                  <Link
                    to={`/runs/${r.id}`}
                    className="flex justify-between items-start px-4 py-2.5 hover:bg-bg-elev"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">Run {r.id.slice(0, 8)}</div>
                      <div className="text-xs text-danger truncate">{r.error}</div>
                    </div>
                    <StatusPill status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-1 text-fg-muted">
        <span className="text-xs uppercase tracking-wider">{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-semibold">{value}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card overflow-hidden">
      <div className="border-b border-border px-4 py-2 text-xs uppercase tracking-wider text-fg-muted">
        {title}
      </div>
      {children}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-6 text-sm text-fg-dim text-center">{children}</div>;
}


