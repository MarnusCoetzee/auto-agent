import type { ReactNode } from "react";

interface Props {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function Empty({ title, description, action, icon }: Props) {
  return (
    <div className="card flex flex-col items-center justify-center py-16 px-6 text-center">
      {icon && <div className="mb-3 text-fg-muted">{icon}</div>}
      <h3 className="font-semibold mb-1">{title}</h3>
      {description && (
        <p className="text-sm text-fg-muted max-w-md mb-4">{description}</p>
      )}
      {action}
    </div>
  );
}
