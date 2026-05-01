import { Bot, Inbox, Outdent, Merge as MergeIcon, ShieldCheck, type LucideIcon } from "lucide-react";
import type { NodeType } from "@/types/api";

const PALETTE: { type: NodeType; label: string; icon: LucideIcon }[] = [
  { type: "input", label: "Input", icon: Inbox },
  { type: "agent", label: "Agent", icon: Bot },
  { type: "merge", label: "Merge", icon: MergeIcon },
  { type: "validator", label: "Validator", icon: ShieldCheck },
  { type: "output", label: "Output", icon: Outdent },
];

export function NodePalette() {
  return (
    <div className="space-y-1">
      <div className="text-[10px] uppercase tracking-wider text-fg-dim mb-2">Drag onto canvas</div>
      {PALETTE.map(({ type, label, icon: Icon }) => (
        <div
          key={type}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData("application/x-node-type", type);
            e.dataTransfer.effectAllowed = "move";
          }}
          className="flex items-center gap-2 px-2 py-1.5 rounded border border-border bg-bg cursor-grab active:cursor-grabbing hover:border-accent/40 transition-colors"
        >
          <Icon size={14} />
          <span className="text-sm">{label}</span>
        </div>
      ))}
    </div>
  );
}
