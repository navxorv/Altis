import { useEffect } from "react";
import {
  Clock,
  Compass,
  Globe,
  LayoutGrid,
  Monitor,
  Play,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  User,
  Users,
} from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "./ui/command";
import type { AccountView, AppPage, Recent } from "../types";

export default function CommandPalette({
  open,
  onOpenChange,
  accounts,
  recents,
  onSelectPage,
  onSelectAccount,
  onLaunchAccount,
  onOpenBrowser,
  onPickRecent,
  onOpenAdd,
  onOpenSettings,
  onCheckHealth,
  onRefreshAll,
  onOpenGamePicker,
  onArrangeClients,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: AccountView[];
  recents: Recent[];
  onSelectPage: (page: AppPage) => void;
  onSelectAccount: (userId: number) => void;
  onLaunchAccount: (userId: number) => void;
  onOpenBrowser: (account: AccountView) => void;
  onPickRecent: (placeId: number) => void;
  onOpenAdd: () => void;
  onOpenSettings: () => void;
  onCheckHealth: () => void;
  onRefreshAll: () => void;
  onOpenGamePicker: () => void;
  onArrangeClients: (action: "tile" | "cascade" | "minimize_all") => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const closeAnd = (fn: () => void) => {
    onOpenChange(false);
    fn();
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Type an account, page, game, or command..." />
      <CommandList>
        <CommandEmpty>No matching accounts, pages, or commands.</CommandEmpty>

        <CommandGroup heading="Quick Actions">
          <CommandItem onSelect={() => closeAnd(onOpenAdd)}>
            <span className="flex items-center gap-2.5">
              <Plus className="h-4 w-4 text-main" />
              Add Roblox account
            </span>
            <span className="text-xs text-muted">Quick Login / Cookie</span>
          </CommandItem>
          <CommandItem onSelect={() => closeAnd(onOpenGamePicker)}>
            <span className="flex items-center gap-2.5">
              <Search className="h-4 w-4 text-dim" />
              Open WebView Game Picker
            </span>
          </CommandItem>
          <CommandItem onSelect={() => closeAnd(onCheckHealth)}>
            <span className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-dim" />
              Check cookie health
            </span>
          </CommandItem>
          <CommandItem onSelect={() => closeAnd(onRefreshAll)}>
            <span className="flex items-center gap-2.5">
              <RefreshCw className="h-4 w-4 text-dim" />
              Refresh presence & avatars
            </span>
          </CommandItem>
          <CommandItem onSelect={() => closeAnd(() => onArrangeClients("tile"))}>
            <span className="flex items-center gap-2.5">
              <LayoutGrid className="h-4 w-4 text-dim" />
              Tile active Roblox windows
            </span>
          </CommandItem>
        </CommandGroup>

        {accounts.length > 0 && (
          <CommandGroup heading="Accounts">
            {accounts.map((a) => (
              <CommandItem
                key={a.user_id}
                value={`${a.alias} ${a.username} ${a.group}`}
                onSelect={() =>
                  closeAnd(() => {
                    onSelectPage("accounts");
                    onSelectAccount(a.user_id);
                  })
                }
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <User className="h-4 w-4 shrink-0 text-dim" />
                  <span className="truncate font-medium text-main">
                    {a.alias || a.username}
                  </span>
                  <span className="truncate font-mono text-xs text-muted">
                    @{a.username}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeAnd(() => onLaunchAccount(a.user_id));
                    }}
                    className="inline-flex items-center gap-1 rounded border border-line bg-elevated px-2 py-1 text-xs text-main hover:border-line-strong"
                  >
                    <Play className="h-3 w-3" />
                    Launch
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeAnd(() => onOpenBrowser(a));
                    }}
                    className="inline-flex items-center gap-1 rounded border border-line bg-base px-2 py-1 text-xs text-dim hover:text-main"
                  >
                    <Globe className="h-3 w-3" />
                  </button>
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {recents.length > 0 && (
          <CommandGroup heading="Recent Games">
            {recents.map((r) => (
              <CommandItem
                key={r.place_id}
                value={`${r.name} ${r.place_id}`}
                onSelect={() =>
                  closeAnd(() => {
                    onSelectPage("accounts");
                    onPickRecent(r.place_id);
                  })
                }
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Clock className="h-4 w-4 shrink-0 text-dim" />
                  <span className="truncate">
                    {r.name || `Place ${r.place_id}`}
                  </span>
                </span>
                <span className="font-mono text-xs text-muted">
                  {r.place_id}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        <CommandGroup heading="Pages">
          <CommandItem onSelect={() => closeAnd(() => onSelectPage("accounts"))}>
            <span className="flex items-center gap-2.5">
              <Users className="h-4 w-4 text-dim" />
              Accounts
            </span>
          </CommandItem>
          <CommandItem onSelect={() => closeAnd(() => onSelectPage("clients"))}>
            <span className="flex items-center gap-2.5">
              <Monitor className="h-4 w-4 text-dim" />
              Active Clients
            </span>
          </CommandItem>
          <CommandItem onSelect={() => closeAnd(() => onSelectPage("utilities"))}>
            <span className="flex items-center gap-2.5">
              <Compass className="h-4 w-4 text-dim" />
              Utilities & Friends
            </span>
          </CommandItem>
          <CommandItem onSelect={() => closeAnd(() => onSelectPage("versions"))}>
            <span className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-dim" />
              Versions & Exploits
            </span>
          </CommandItem>
          <CommandItem onSelect={() => closeAnd(() => onSelectPage("control"))}>
            <span className="flex items-center gap-2.5">
              <SlidersHorizontal className="h-4 w-4 text-dim" />
              Account Control (Nexus)
            </span>
          </CommandItem>
          <CommandItem onSelect={() => closeAnd(() => onSelectPage("logs"))}>
            <span className="flex items-center gap-2.5">
              <ScrollText className="h-4 w-4 text-dim" />
              Activity Logs
            </span>
          </CommandItem>
          <CommandItem onSelect={() => closeAnd(onOpenSettings)}>
            <span className="flex items-center gap-2.5">
              <Settings className="h-4 w-4 text-dim" />
              Settings
            </span>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
