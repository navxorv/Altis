import { useMemo, useRef, useState } from "react";
import {
  Clock,
  Gamepad2,
  Home,
  LayoutGrid,
  List,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
} from "lucide-react";
import { api } from "../api";
import { toast } from "../toast";
import { cn } from "../lib/utils";
import AccountRow from "./AccountRow";
import GamePanel from "./GamePanel";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Input } from "./ui/input";
import { Select } from "./ui/select";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";
import { Tooltip } from "./ui/tooltip";
import type {
  AccountHealth,
  AccountView,
  GameInfo,
  PresenceView,
  Recent,
  Settings,
} from "../types";

function groupMeta(name: string): { order: number; label: string } {
  const m = name.match(/^(\d{1,3})\s*(.+)?$/);
  if (m) return { order: parseInt(m[1], 10), label: (m[2] ?? name).trim() };
  return { order: 1000, label: name };
}

export default function AccountsPage({
  accounts,
  loading,
  presence,
  avatars,
  health,
  checkingHealth,
  settings,
  selected,
  checked,
  batchLaunching,
  launchMode,
  placeId,
  jobId,
  game,
  gameLoading,
  gameError,
  recents,
  onSelect,
  onToggleCheck,
  onToggleCheckAll,
  onSetLaunchMode,
  onSetPlaceId,
  onSetJobId,
  onLaunch,
  onLaunchChecked,
  onSaveLaunchToAccount,
  onOpenAdd,
  onRefreshAll,
  onCheckHealthAll,
  onOpenBrowser,
  onRemove,
  onRename,
  onEditNotes,
  onMoveGroup,
  onUtilities,
  onToggleAutoRelaunch,
  onReorder,
}: {
  accounts: AccountView[];
  loading: boolean;
  presence: Record<number, PresenceView>;
  avatars: Record<number, string>;
  health: Record<number, AccountHealth>;
  checkingHealth: boolean;
  settings: Settings | null;
  selected: number | null;
  checked: Set<number>;
  batchLaunching: boolean;
  launchMode: "game" | "home";
  placeId: string;
  jobId: string;
  game: GameInfo | null;
  gameLoading: boolean;
  gameError: string | null;
  recents: Recent[];
  onSelect: (userId: number) => void;
  onToggleCheck: (userId: number) => void;
  onToggleCheckAll: () => void;
  onSetLaunchMode: (mode: "game" | "home") => void;
  onSetPlaceId: (v: string) => void;
  onSetJobId: (v: string) => void;
  onLaunch: (userId: number) => void;
  onLaunchChecked: () => void;
  onSaveLaunchToAccount: () => void;
  onOpenAdd: () => void;
  onRefreshAll: () => void;
  onCheckHealthAll: () => void;
  onOpenBrowser: (a: AccountView) => void;
  onRemove: (a: AccountView) => void;
  onRename: (userId: number, alias: string) => void;
  onEditNotes: (a: AccountView) => void;
  onMoveGroup: (a: AccountView) => void;
  onUtilities: (a: AccountView) => void;
  onToggleAutoRelaunch: (a: AccountView) => void;
  onReorder: (fromId: number, targetId: number) => void;
}) {
  const [groupFilter, setGroupFilter] = useState<string>("__all__");
  const [viewMode, setViewMode] = useState<"table" | "grid">(() => {
    const saved = localStorage.getItem("altis_accounts_view");
    return saved === "grid" ? "grid" : "table";
  });
  const dragId = useRef<number | null>(null);

  function switchView(mode: "table" | "grid") {
    setViewMode(mode);
    localStorage.setItem("altis_accounts_view", mode);
  }

  const groupTabs = useMemo(() => {
    const map = new Map<
      string,
      { raw: string; label: string; order: number; count: number }
    >();
    for (const a of accounts) {
      const existing = map.get(a.group);
      if (existing) {
        existing.count++;
      } else {
        const meta = groupMeta(a.group);
        map.set(a.group, {
          raw: a.group,
          label: meta.label,
          order: meta.order,
          count: 1,
        });
      }
    }
    return [...map.values()].sort(
      (a, b) => a.order - b.order || a.label.localeCompare(b.label)
    );
  }, [accounts]);

  const filtered = useMemo(() => {
    const list =
      groupFilter === "__all__"
        ? accounts
        : accounts.filter((a) => a.group === groupFilter);

    const groups = new Map<string, AccountView[]>();
    for (const a of list) {
      if (!groups.has(a.group)) groups.set(a.group, []);
      groups.get(a.group)!.push(a);
    }
    for (const arr of groups.values()) {
      arr.sort(
        (a, b) =>
          a.order - b.order ||
          (a.alias || a.username).localeCompare(b.alias || b.username)
      );
    }
    return [...groups.entries()]
      .map(([g, accs]) => [g, groupMeta(g), accs] as const)
      .sort(
        (a, b) => a[1].order - b[1].order || a[1].label.localeCompare(b[1].label)
      )
      .map(([g, meta, accs]) => [g, meta.label, accs] as const);
  }, [accounts, groupFilter]);

  const flatFiltered = useMemo(
    () => filtered.flatMap(([, , accs]) => accs),
    [filtered]
  );

  const showGamePanel =
    launchMode === "game" &&
    placeId.length >= 3 &&
    (gameLoading || !!game || !!gameError);

  const allChecked = accounts.length > 0 && checked.size === accounts.length;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4 border-b border-line bg-base px-6 pb-4 pt-5">
        <div>
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-[22px] font-semibold tracking-tight text-main leading-tight">
              Accounts
            </h1>
            <span className="font-mono text-[13px] tabular-nums text-muted">
              {accounts.length}
            </span>
          </div>
          <p className="mt-0.5 text-[13px] text-dim">
            Select, organize, and launch Roblox sessions from one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {groupTabs.length > 1 && (
            <div className="w-[168px]">
              <Select
                value={groupFilter}
                onChange={setGroupFilter}
                options={[
                  { value: "__all__", label: `All groups (${accounts.length})` },
                  ...groupTabs.map((g) => ({
                    value: g.raw,
                    label: `${g.label} (${g.count})`,
                  })),
                ]}
              />
            </div>
          )}

          <div className="flex items-center gap-3 px-2">
            <button
              type="button"
              aria-label="Table view"
              onClick={() => switchView("table")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-1 text-[13px] font-medium transition-colors",
                viewMode === "table"
                  ? "border-main text-main"
                  : "border-transparent text-dim hover:text-main"
              )}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => switchView("grid")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-1 text-[13px] font-medium transition-colors",
                viewMode === "grid"
                  ? "border-main text-main"
                  : "border-transparent text-dim hover:text-main"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
          </div>

          <Tooltip label="Refresh presence & avatars" side="bottom">
            <Button
              variant="outline"
              size="icon"
              aria-label="Refresh presence and avatars"
              onClick={onRefreshAll}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </Tooltip>

          <Button
            variant="outline"
            onClick={onCheckHealthAll}
            disabled={checkingHealth || !accounts.length}
          >
            <ShieldCheck className="h-4 w-4" />
            <span className="hidden sm:inline">
              {checkingHealth ? "Checking..." : "Check Health"}
            </span>
          </Button>

          <Button variant="primary" onClick={onOpenAdd}>
            <Plus className="h-4 w-4" />
            <span>Add Account</span>
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-base">
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-dim">
            Loading accounts...
          </div>
        ) : accounts.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="max-w-sm space-y-1">
              <h2 className="text-[15px] font-semibold text-main">
                No Roblox accounts added
              </h2>
              <p className="text-[13px] text-dim">
                Add an account using Quick Log In, an isolated browser session,
                or a .ROBLOSECURITY cookie.
              </p>
            </div>
            <Button variant="primary" onClick={onOpenAdd}>
              <Plus className="h-4 w-4" />
              Add Account
            </Button>
          </div>
        ) : viewMode === "table" ? (
          <div className="px-2">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10 pr-1">
                    <Checkbox
                      checked={allChecked}
                      onCheckedChange={onToggleCheckAll}
                      aria-label="Check all accounts"
                    />
                  </TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden w-[130px] lg:table-cell">
                    Group
                  </TableHead>
                  <TableHead className="w-[112px] text-right">Robux</TableHead>
                  <TableHead className="w-[140px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {flatFiltered.map((a) => (
                  <AccountRow
                    key={a.user_id}
                    viewMode="table"
                    account={a}
                    presence={presence[a.user_id]}
                    avatarUrl={avatars[a.user_id]}
                    hideUsername={settings?.hide_usernames}
                    disableImages={settings?.disable_images}
                    showPresence={settings?.show_presence !== false}
                    selected={selected === a.user_id}
                    checked={checked.has(a.user_id)}
                    health={health[a.user_id]}
                    onSelect={() => onSelect(a.user_id)}
                    onToggleCheck={() => onToggleCheck(a.user_id)}
                    onLaunch={() => onLaunch(a.user_id)}
                    onOpenBrowser={() => onOpenBrowser(a)}
                    onRemove={() => onRemove(a)}
                    onRename={(alias) => onRename(a.user_id, alias)}
                    onEditNotes={() => onEditNotes(a)}
                    onMoveGroup={() => onMoveGroup(a)}
                    onUtilities={() => onUtilities(a)}
                    onToggleAutoRelaunch={() => onToggleAutoRelaunch(a)}
                    onDragStartRow={() => {
                      dragId.current = a.user_id;
                    }}
                    onDropRow={() => {
                      if (dragId.current != null) {
                        onReorder(dragId.current, a.user_id);
                        dragId.current = null;
                      }
                    }}
                  />
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="space-y-5 p-6">
            {filtered.map(([group, label, accs]) => (
              <div key={group}>
                {filtered.length > 1 && (
                  <div className="mb-2.5 flex items-center justify-between text-[13px] font-semibold text-main">
                    <span>{label}</span>
                    <span className="font-mono text-xs text-muted">
                      {accs.length}
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {accs.map((a) => (
                    <AccountRow
                      key={a.user_id}
                      viewMode="grid"
                      account={a}
                      presence={presence[a.user_id]}
                      avatarUrl={avatars[a.user_id]}
                      hideUsername={settings?.hide_usernames}
                      disableImages={settings?.disable_images}
                      showPresence={settings?.show_presence !== false}
                      selected={selected === a.user_id}
                      checked={checked.has(a.user_id)}
                      health={health[a.user_id]}
                      onSelect={() => onSelect(a.user_id)}
                      onToggleCheck={() => onToggleCheck(a.user_id)}
                      onLaunch={() => onLaunch(a.user_id)}
                      onOpenBrowser={() => onOpenBrowser(a)}
                      onRemove={() => onRemove(a)}
                      onRename={(alias) => onRename(a.user_id, alias)}
                      onEditNotes={() => onEditNotes(a)}
                      onMoveGroup={() => onMoveGroup(a)}
                      onUtilities={() => onUtilities(a)}
                      onToggleAutoRelaunch={() => onToggleAutoRelaunch(a)}
                      onDragStartRow={() => {
                        dragId.current = a.user_id;
                      }}
                      onDropRow={() => {
                        if (dragId.current != null) {
                          onReorder(dragId.current, a.user_id);
                          dragId.current = null;
                        }
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-line bg-panel">
        {showGamePanel && (
          <GamePanel loading={gameLoading} error={gameError} info={game} />
        )}

        <div className="flex h-[52px] items-center gap-2 px-6">
          <div className="flex shrink-0 items-center gap-3 pr-2">
            <button
              type="button"
              aria-label="Game mode"
              onClick={() => onSetLaunchMode("game")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-1 text-[13px] font-medium transition-colors",
                launchMode === "game"
                  ? "border-main text-main"
                  : "border-transparent text-dim hover:text-main"
              )}
            >
              <Gamepad2 className="h-4 w-4" />
              <span>Game</span>
            </button>
            <button
              type="button"
              aria-label="Homepage mode"
              onClick={() => onSetLaunchMode("home")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-1 text-[13px] font-medium transition-colors",
                launchMode === "home"
                  ? "border-main text-main"
                  : "border-transparent text-dim hover:text-main"
              )}
            >
              <Home className="h-4 w-4" />
              <span>Home</span>
            </button>
          </div>

          {launchMode === "game" ? (
            <>
              <DropdownMenu>
                <Tooltip label="Recent games" side="top">
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Recent games"
                    >
                      <Clock className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                </Tooltip>
                <DropdownMenuContent align="start" side="top" className="w-72">
                  {recents.length === 0 ? (
                    <div className="px-3 py-2 text-[13px] text-dim">
                      No recent games
                    </div>
                  ) : (
                    recents.map((r) => (
                      <DropdownMenuItem
                        key={r.place_id}
                        onSelect={() => {
                          onSetPlaceId(String(r.place_id));
                          onSetJobId("");
                        }}
                        className="justify-between"
                      >
                        <span className="truncate">
                          {r.name || `Place ${r.place_id}`}
                        </span>
                        <span className="font-mono text-xs text-muted">
                          {r.place_id}
                        </span>
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              <Tooltip label="Pick game in WebView" side="top">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Pick game in WebView"
                  onClick={() =>
                    api
                      .openGamePicker(selected)
                      .catch((e) => toast(String(e), "err"))
                  }
                >
                  <Search className="h-4 w-4" />
                </Button>
              </Tooltip>

              <Input
                value={placeId}
                onChange={(e) => onSetPlaceId(e.target.value)}
                placeholder="Place ID or VIP link"
                className="w-40 shrink-0 font-mono lg:w-48"
              />
              <Input
                value={jobId}
                onChange={(e) => onSetJobId(e.target.value)}
                placeholder="Job ID (optional)"
                className="min-w-[100px] flex-1 font-mono"
              />

              <Tooltip label="Save Place & Job ID to selected account" side="top">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Save Place and Job ID to selected account"
                  onClick={onSaveLaunchToAccount}
                  disabled={selected == null}
                >
                  <Save className="h-4 w-4" />
                </Button>
              </Tooltip>
            </>
          ) : (
            <div className="flex min-w-0 flex-1 items-center px-1 text-[13px] text-dim">
              Open Roblox WebView Home to browse games or pick a Place ID.
            </div>
          )}

          <Button
            variant="primary"
            onClick={onLaunchChecked}
            disabled={batchLaunching || (checked.size === 0 && selected == null)}
            className="shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            <span>
              {batchLaunching
                ? "Launching..."
                : launchMode === "home"
                ? checked.size > 0
                  ? `Open Home (${checked.size})`
                  : "Open Home"
                : checked.size > 0
                ? `Launch (${checked.size})`
                : "Launch Selected"}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
