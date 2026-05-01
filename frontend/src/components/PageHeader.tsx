import type { ReactNode } from "react";

interface Props {
  title: ReactNode;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: Props) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4 bg-bg-panel">
      <div className="min-w-0 flex-1">
        {typeof title === "string" ? (
          <h1 className="text-lg font-semibold">{title}</h1>
        ) : (
          title
        )}
        {description && <p className="text-sm text-fg-muted mt-0.5">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
