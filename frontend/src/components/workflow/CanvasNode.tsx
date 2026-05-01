import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Bot, Inbox, Outdent, Merge as MergeIcon, ShieldCheck, type LucideIcon } from "lucide-react";
import type { NodeType, StepStatus } from "@/types/api";
import { cn } from "@/lib/utils";

export interface CanvasNodeData {
  label: string;
  type: NodeType;
  agentName?: string | null;
  status?: StepStatus;
  hasError?: boolean;
  durationMs?: number | null;
  isMissingAgent?: boolean;
  [key: string]: unknown;
}

const ICON: Record<NodeType, LucideIcon> = {
  input: Inbox,
  agent: Bot,
  merge: MergeIcon,
  router: MergeIcon,
  validator: ShieldCheck,
  output: Outdent,
};

export function CanvasNode({ data, selected }: NodeProps) {
  const d = data as CanvasNodeData;
  const Icon = ICON[d.type] || Bot;
  const status = d.status || "pending";

  return (
    <div
      className={cn(
        "min-w-[180px] rounded-md bg-bg-panel border-2 px-3 py-2.5 shadow-sm transition-all",
        selected ? "ring-2 ring-accent/60" : "",
        status === "running" ? "border-accent shadow-[0_0_0_3px_rgba(110,231,183,0.18)]" : "",
        status === "completed" ? "border-accent/50" : "",
        status === "failed" ? "border-danger" : "",
        status === "pending" ? "border-border" : "",
        d.isMissingAgent ? "border-warn" : "",
      )}
    >
      {d.type !== "input" && <Handle type="target" position={Position.Left} />}
      {d.type !== "output" && <Handle type="source" position={Position.Right} />}

      <div className="flex items-center gap-2">
        <div
          className={cn(
            "h-6 w-6 rounded flex items-center justify-center shrink-0",
            d.type === "agent" ? "bg-accent/15 text-accent" : "bg-bg-elev text-fg-muted",
          )}
        >
          <Icon size={14} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium truncate">{d.label}</div>
          <div className="text-[10px] text-fg-dim uppercase tracking-wider">
            {d.type}
            {d.type === "agent" && d.agentName && (
              <span className="text-fg-muted normal-case ml-1.5">
                · {d.agentName}
              </span>
            )}
          </div>
        </div>
        {status === "running" && (
          <div className="h-2 w-2 rounded-full bg-accent animate-pulse" />
        )}
        {status === "completed" && (
          <div className="h-2 w-2 rounded-full bg-accent/70" />
        )}
        {status === "failed" && (
          <div className="h-2 w-2 rounded-full bg-danger" />
        )}
      </div>
      {d.isMissingAgent && (
        <div className="mt-1.5 text-[10px] text-warn">No agent assigned</div>
      )}
      {d.durationMs != null && (
        <div className="mt-1.5 text-[10px] text-fg-dim">{d.durationMs}ms</div>
      )}
    </div>
  );
}

export const NODE_TYPES = { canvas: CanvasNode };
