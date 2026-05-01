import type { Node } from "@xyflow/react";
import { useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import type { CanvasNodeData } from "./CanvasNode";
import type { NodeType } from "@/types/api";

interface Props {
  node: Node<CanvasNodeData> | null;
  onChange: (patch: Partial<CanvasNodeData> & { agentId?: string | null }) => void;
  onDelete: () => void;
  agentIdByNodeKey: Record<string, string | null>;
  nodeKey: string;
}

export function NodeConfigPanel({ node, onChange, onDelete, agentIdByNodeKey, nodeKey }: Props) {
  const agentsQ = useQuery({ queryKey: ["agents"], queryFn: api.listAgents });

  if (!node) {
    return (
      <div className="p-4 text-sm text-fg-muted">
        Select a node to configure it, or drag a new node from the palette.
      </div>
    );
  }

  const data = node.data as CanvasNodeData;
  const agentId = agentIdByNodeKey[nodeKey] ?? null;
  const agent = agentsQ.data?.find((a) => a.id === agentId) ?? null;

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[10px] uppercase tracking-wider text-fg-dim">{data.type}</div>
        <button onClick={onDelete} className="btn-danger h-7 px-2">
          <Trash2 size={12} />
        </button>
      </div>
      <div>
        <label className="label">Label</label>
        <input
          className="input"
          value={data.label}
          onChange={(e) => onChange({ label: e.target.value })}
        />
      </div>
      {data.type !== "input" && data.type !== "output" && (
        <div>
          <label className="label">Type</label>
          <select
            className="input"
            value={data.type}
            onChange={(e) => onChange({ type: e.target.value as NodeType })}
          >
            <option value="agent">agent</option>
            <option value="merge">merge</option>
            <option value="validator">validator</option>
          </select>
        </div>
      )}
      {data.type === "agent" && (
        <div>
          <label className="label">Agent</label>
          <select
            className="input"
            value={agentId || ""}
            onChange={(e) => {
              const id = e.target.value || null;
              const a = agentsQ.data?.find((x) => x.id === id);
              onChange({
                agentId: id,
                agentName: a?.name || null,
                label: a?.name || data.label,
              });
            }}
          >
            <option value="" disabled>Select an agent…</option>
            {agentsQ.data?.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
          {agent && (
            <div className="mt-2 text-xs text-fg-muted">
              <div>Model: <span className="font-mono text-fg">{agent.modelConfig.model}</span></div>
              <div className="line-clamp-3 mt-1">{agent.role}</div>
            </div>
          )}
          {!agent && agentsQ.data && agentsQ.data.length === 0 && (
            <p className="text-xs text-warn mt-1">
              No agents yet. <a href="/agents/new" className="underline">Create one</a>.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
