import { PageHeader } from "@/components/PageHeader";

export function SettingsPage() {
  return (
    <div className="h-full flex flex-col">
      <PageHeader title="Settings" />
      <div className="flex-1 overflow-auto p-6">
        <div className="card p-4 max-w-xl space-y-3 text-sm">
          <h3 className="font-medium">Auto Agent — local-first</h3>
          <p className="text-fg-muted">
            All data is stored in <code className="font-mono text-xs">backend/app.db</code> on this machine. API keys are
            obfuscated at rest. The backend is expected to run at <code className="font-mono text-xs">http://127.0.0.1:8000</code>.
          </p>
          <p className="text-fg-muted">
            For more advanced configuration (CORS origins, architect provider/model defaults), set environment variables
            for the backend before starting it.
          </p>
        </div>
      </div>
    </div>
  );
}
