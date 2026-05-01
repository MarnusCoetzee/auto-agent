import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown, ChevronRight } from "lucide-react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/ui/StatusPill";
import { formatDate, formatDuration, prettyJson } from "@/lib/utils";
import type { RunStep } from "@/types/api";

export function RunDetailPage() {
  const { id } = useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["run", id],
    queryFn: () => api.getRun(id!),
    enabled: !!id,
    refetchInterval: (query) => {
      const status = (query.state.data as { status?: string } | undefined)?.status;
      return status === "running" || status === "pending" ? 2000 : false;
    },
  });
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);

  if (isLoading || !data) {
    return (
      <div className="h-full flex flex-col">
        <PageHeader title="Run" />
        <div className="p-6 text-fg-muted">Loading…</div>
      </div>
    );
  }

  const selectedStep = data.steps.find((s) => s.id === selectedStepId) || data.steps[0] || null;

  return (
    <div className="h-full flex flex-col">
      <PageHeader
        title={`Run ${data.id.slice(0, 8)}`}
        description={`Started ${formatDate(data.startedAt)} · ${data.completedAt ? formatDate(data.completedAt) : "in progress"}`}
        actions={
          <>
            <Link to={`/workflows/${data.workflowId}`} className="btn-ghost">
              <ArrowLeft size={14} />
              Workflow
            </Link>
            <StatusPill status={data.status} />
          </>
        }
      />
      <div className="flex-1 overflow-hidden grid grid-cols-[320px_1fr]">
        <aside className="border-r border-border overflow-auto">
          <div className="px-4 py-2 text-[10px] uppercase tracking-wider text-fg-dim border-b border-border">
            Steps ({data.steps.length})
          </div>
          <ul>
            {data.steps.map((s) => (
              <li key={s.id}>
                <button
                  onClick={() => setSelectedStepId(s.id)}
                  className={`w-full text-left px-4 py-2.5 border-b border-border flex items-center justify-between hover:bg-bg-elev ${
                    selectedStep?.id === s.id ? "bg-bg-elev" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{s.nodeKey}</div>
                    <div className="text-[10px] text-fg-dim mt-0.5">
                      {formatDuration(s.durationMs)}
                      {s.tokenUsage?.totalTokens != null && ` · ${s.tokenUsage.totalTokens} tok`}
                    </div>
                  </div>
                  <StatusPill status={s.status} />
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="overflow-auto p-6 space-y-4">
          {data.error && (
            <div className="card border-danger/40 bg-danger/5 p-4">
              <div className="text-xs uppercase tracking-wider text-danger mb-1">Run Error</div>
              <pre className="text-xs whitespace-pre-wrap font-mono">{data.error}</pre>
            </div>
          )}
          <Section title="Workflow Input" defaultOpen>
            <Json value={data.input} />
          </Section>

          {selectedStep && <StepInspector step={selectedStep} />}

          <Section title="Final Output" defaultOpen={data.status === "completed"}>
            <Json value={data.finalOutput} />
          </Section>
        </section>
      </div>
    </div>
  );
}

function StepInspector({ step }: { step: RunStep }) {
  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <div className="text-xs uppercase tracking-wider text-fg-muted">Step</div>
            <h3 className="text-base font-semibold">{step.nodeKey}</h3>
          </div>
          <StatusPill status={step.status} />
        </div>
        <div className="grid grid-cols-3 gap-4 text-sm">
          <Field label="Model" value={step.model || "—"} mono />
          <Field label="Duration" value={formatDuration(step.durationMs)} />
          <Field
            label="Tokens"
            value={
              step.tokenUsage
                ? `${step.tokenUsage.promptTokens ?? 0} in / ${step.tokenUsage.completionTokens ?? 0} out`
                : "—"
            }
          />
        </div>
        {step.error && (
          <pre className="mt-3 text-xs text-danger font-mono whitespace-pre-wrap">{step.error}</pre>
        )}
      </div>

      <Section title="Input" defaultOpen>
        <Json value={step.input} />
      </Section>
      {step.prompt && (
        <Section title="Prompt">
          <pre className="text-xs font-mono whitespace-pre-wrap bg-bg p-3 rounded border border-border max-h-96 overflow-auto">
            {step.prompt}
          </pre>
        </Section>
      )}
      <Section title="Output" defaultOpen>
        <Json value={step.output} />
      </Section>
      {step.rawModelResponse != null && (
        <Section title="Raw Model Response">
          <Json value={step.rawModelResponse} />
        </Section>
      )}
    </div>
  );
}

function Field({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-fg-dim mb-0.5">{label}</div>
      <div className={mono ? "font-mono text-sm" : "text-sm"}>{value}</div>
    </div>
  );
}

function Section({
  title,
  children,
  defaultOpen,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className="card overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-wider text-fg-muted hover:bg-bg-elev"
      >
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        {title}
      </button>
      {open && <div className="p-4 border-t border-border">{children}</div>}
    </div>
  );
}

function Json({ value }: { value: unknown }) {
  if (value === undefined || value === null) {
    return <div className="text-sm text-fg-dim italic">(none)</div>;
  }
  if (typeof value === "string") {
    return (
      <pre className="text-sm font-mono whitespace-pre-wrap bg-bg p-3 rounded border border-border max-h-96 overflow-auto">
        {value}
      </pre>
    );
  }
  return (
    <pre className="text-xs font-mono whitespace-pre-wrap bg-bg p-3 rounded border border-border max-h-96 overflow-auto">
      {prettyJson(value)}
    </pre>
  );
}
