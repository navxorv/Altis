import {
  Compass,
  Monitor,
  ScrollText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { Tooltip } from "./ui/tooltip";
import { cn } from "../lib/utils";
import type { AppPage } from "../types";

interface NavItem {
  id: AppPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export default function Sidebar({
  active,
  onSelect,
  onOpenSettings,
  activeClientsCount,
}: {
  active: AppPage;
  onSelect: (page: AppPage) => void;
  onOpenSettings: () => void;
  activeClientsCount: number;
}) {
  const items: NavItem[] = [
    { id: "accounts", label: "Accounts", icon: Users },
    { id: "clients", label: "Active Clients", icon: Monitor },
    { id: "utilities", label: "Utilities & Friends", icon: Compass },
    { id: "versions", label: "Versions & Exploits", icon: ShieldCheck },
    { id: "control", label: "Account Control", icon: SlidersHorizontal },
    { id: "logs", label: "Activity Logs", icon: ScrollText },
  ];

  return (
    <aside className="relative z-20 flex w-[60px] shrink-0 flex-col items-center border-r border-line bg-sidebar py-3">
      <nav className="flex flex-1 flex-col items-center gap-2">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <Tooltip key={item.id} label={item.label} side="right">
              <button
                type="button"
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                onClick={() => onSelect(item.id)}
                className={cn(
                  "relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border transition-colors",
                  isActive
                    ? "border-line-strong bg-active text-main"
                    : "border-transparent text-dim hover:bg-elevated hover:text-main"
                )}
              >
                <Icon className="h-[19px] w-[19px]" />
                {item.id === "clients" && activeClientsCount > 0 && (
                  <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-good/85" />
                )}
              </button>
            </Tooltip>
          );
        })}
      </nav>

      <div className="pt-2">
        <Tooltip label="Settings" side="right">
          <button
            type="button"
            aria-label="Settings"
            onClick={onOpenSettings}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-transparent text-dim transition-colors hover:bg-elevated hover:text-main"
          >
            <Settings className="h-[19px] w-[19px]" />
          </button>
        </Tooltip>
      </div>
    </aside>
  );
}
