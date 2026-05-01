import { NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard,
  Bot,
  Workflow,
  History,
  Plug,
  Sparkles,
  Settings as SettingsIcon,
} from "lucide-react";
import { ToastViewport } from "./ui/Toast";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/agents", label: "Agents", icon: Bot },
  { to: "/workflows", label: "Workflows", icon: Workflow },
  { to: "/runs", label: "Runs", icon: History },
  { to: "/providers", label: "Providers", icon: Plug },
  { to: "/templates", label: "Templates", icon: Sparkles },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

export function Layout() {
  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <aside className="w-56 shrink-0 border-r border-border bg-bg-panel flex flex-col">
        <div className="px-4 py-5">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-md bg-accent flex items-center justify-center text-accent-contrast text-xs font-bold">
              AA
            </div>
            <div>
              <div className="text-sm font-semibold leading-none">Auto Agent</div>
              <div className="text-[10px] text-fg-dim mt-0.5 uppercase tracking-wider">
                Local Studio
              </div>
            </div>
          </div>
        </div>
        <nav className="flex-1 px-2 space-y-0.5">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors",
                  isActive
                    ? "bg-bg-elev text-fg"
                    : "text-fg-muted hover:text-fg hover:bg-bg-elev",
                )
              }
            >
              <Icon size={16} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="px-3 py-3 border-t border-border text-[10px] text-fg-dim">
          <div>Local-first · v0.1</div>
          <div className="mt-1">SQLite · 127.0.0.1</div>
        </div>
      </aside>
      <main className="flex-1 overflow-hidden">
        <Outlet />
      </main>
      <ToastViewport />
    </div>
  );
}
