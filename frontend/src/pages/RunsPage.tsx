import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { Empty } from "@/components/ui/Empty";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatDate } from "@/lib/utils";

export function RunsPage() {
  const { data, isLoading } = useQuery({ queryKey: ["runs"], queryFn: () => api.listRuns() });
  const wfQ = useQuery({ queryKey: ["workflows"], queryFn: api.listWorkflows });

  const wfMap = new Map((wfQ.data || []).map((w) => [w.id, w.name]));

  return (
    <div className="h-full flex flex-col">
      <PageHeader title="Runs" description="Every workflow execution and its full trace." />
      <div className="flex-1 overflow-auto p-6">
        {isLoading ? null : !data || data.length === 0 ? (
          <Empty icon={<History size={32} />} title="No runs yet" />
        ) : (
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-bg-elev">
                <tr className="text-left text-xs uppercase tracking-wider text-fg-muted">
                  <th className="px-4 py-2.5 font-medium">Run</th>
                  <th className="px-4 py-2.5 font-medium">Workflow</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Started</th>
                  <th className="px-4 py-2.5 font-medium">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.map((r) => (
                  <tr key={r.id} className="hover:bg-bg-elev">
                    <td className="px-4 py-2.5">
                      <Link to={`/runs/${r.id}`} className="font-mono text-xs hover:text-accent">
                        {r.id.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">
                      <Link to={`/workflows/${r.workflowId}`} className="hover:text-accent">
                        {wfMap.get(r.workflowId) || r.workflowId.slice(0, 8)}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5"><StatusPill status={r.status} /></td>
                    <td className="px-4 py-2.5 text-fg-muted">{formatDate(r.startedAt)}</td>
                    <td className="px-4 py-2.5 text-fg-muted">{formatDate(r.completedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
