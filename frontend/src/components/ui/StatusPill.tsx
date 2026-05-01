export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    completed: "border-accent/40 text-accent bg-accent/5",
    failed: "border-danger/40 text-danger bg-danger/5",
    running: "border-accent/60 text-accent bg-accent/10 animate-pulse",
    pending: "border-fg-dim/40 text-fg-dim",
    skipped: "border-fg-dim/40 text-fg-dim",
  };
  return <span className={`pill ${styles[status] || "border-border text-fg-muted"}`}>{status}</span>;
}
