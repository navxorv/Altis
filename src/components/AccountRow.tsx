import { useEffect, useState } from "react";
import {
  Copy,
  Edit3,
  FolderInput,
  Globe,
  KeyRound,
  MoreHorizontal,
  Play,
  RotateCw,
  StickyNote,
  Trash2,
  User,
  Wrench,
} from "lucide-react";
import { api } from "../api";
import { toast } from "../toast";
import { cn } from "../lib/utils";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { TableCell, TableRow } from "./ui/table";
import { Tooltip } from "./ui/tooltip";
import type { AccountHealth, AccountView, PresenceView } from "../types";
import { PresenceLabel } from "../types";

const presenceDotColor: Record<number, string> = {
  0: "bg-muted",
  1: "bg-good/85",
  2: "bg-main",
  3: "bg-warn/85",
};

export interface AccountItemProps {
  account: AccountView;
  presence?: PresenceView;
  avatarUrl?: string;
  hideUsername?: boolean;
  disableImages?: boolean;
  showPresence?: boolean;
  selected: boolean;
  checked?: boolean;
  health?: AccountHealth;
  viewMode: "table" | "grid";
  onSelect: () => void;
  onToggleCheck?: () => void;
  onLaunch: () => void;
  onOpenBrowser: () => void;
  onRemove: () => void;
  onRename: (alias: string) => void;
  onEditNotes: () => void;
  onMoveGroup: () => void;
  onUtilities: () => void;
  onToggleAutoRelaunch: () => void;
  onDragStartRow: () => void;
  onDropRow: () => void;
}

export default function AccountRow(props: AccountItemProps) {
  const {
    account,
    presence,
    avatarUrl,
    hideUsername,
    disableImages,
    showPresence = true,
    selected,
    checked = false,
    health,
    viewMode,
    onSelect,
    onToggleCheck,
    onLaunch,
    onOpenBrowser,
    onRemove,
    onRename,
    onEditNotes,
    onMoveGroup,
    onUtilities,
    onToggleAutoRelaunch,
    onDragStartRow,
    onDropRow,
  } = props;

  const [dragOver, setDragOver] = useState(false);
  const [robux, setRobux] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [aliasDraft, setAliasDraft] = useState(account.alias);

  useEffect(() => {
    let alive = true;
    api
      .getRobux(account.user_id)
      .then((r) => {
        if (alive) setRobux(r);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [account.user_id]);

  const displayName = hideUsername
    ? account.alias || "Account"
    : account.alias || account.username;
  const pType = presence?.presence_type ?? 0;

  async function copyCookie() {
    try {
      const c = await api.revealCookie(account.user_id);
      await navigator.clipboard.writeText(c);
      toast("Cookie copied");
    } catch (e) {
      toast(String(e), "err");
    }
  }

  async function copyPassword() {
    try {
      const p = await api.revealPassword(account.user_id);
      if (!p) {
        toast("No password saved for this account", "err");
      } else {
        await navigator.clipboard.writeText(p);
        toast("Password copied");
      }
    } catch (e) {
      toast(String(e), "err");
    }
  }

  function commitRename() {
    setEditing(false);
    if (aliasDraft !== account.alias) onRename(aliasDraft.trim());
  }

  const dragProps = {
    draggable: !editing,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = "move";
      onDragStartRow();
    },
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(true);
    },
    onDragLeave: () => setDragOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      onDropRow();
    },
  };

  const actionMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Account actions"
          onClick={(e) => e.stopPropagation()}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem
          onSelect={() => {
            setAliasDraft(account.alias);
            setEditing(true);
          }}
        >
          <Edit3 className="h-3.5 w-3.5 text-dim" />
          Rename alias
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onEditNotes}>
          <StickyNote className="h-3.5 w-3.5 text-dim" />
          Edit notes
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onMoveGroup}>
          <FolderInput className="h-3.5 w-3.5 text-dim" />
          Move to group
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onOpenBrowser}>
          <Globe className="h-3.5 w-3.5 text-dim" />
          Open isolated browser
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onUtilities}>
          <Wrench className="h-3.5 w-3.5 text-dim" />
          Account utilities
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onToggleAutoRelaunch}>
          <RotateCw className="h-3.5 w-3.5 text-dim" />
          {account.auto_relaunch
            ? "Disable auto-relaunch"
            : "Enable auto-relaunch"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={copyCookie}>
          <Copy className="h-3.5 w-3.5 text-dim" />
          Copy cookie
        </DropdownMenuItem>
        {account.has_password && (
          <DropdownMenuItem onSelect={copyPassword}>
            <KeyRound className="h-3.5 w-3.5 text-dim" />
            Copy password
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem danger onSelect={onRemove}>
          <Trash2 className="h-3.5 w-3.5" />
          Remove account
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const avatar = (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-elevated text-dim">
      {avatarUrl && !disableImages ? (
        <img
          src={avatarUrl}
          alt=""
          className="h-full w-full object-cover"
          draggable={false}
        />
      ) : (
        <User className="h-4 w-4 text-dim" />
      )}
    </div>
  );

  const nameBlock = editing ? (
    <input
      autoFocus
      value={aliasDraft}
      onChange={(e) => setAliasDraft(e.target.value)}
      onBlur={commitRename}
      onKeyDown={(e) => {
        if (e.key === "Enter") commitRename();
        if (e.key === "Escape") setEditing(false);
      }}
      onClick={(e) => e.stopPropagation()}
      placeholder={account.username}
      className="h-8 w-full max-w-[200px] rounded-md border border-line-strong bg-elevated px-2.5 text-[13.5px] text-main outline-none"
    />
  ) : (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <span className="truncate text-[14px] font-medium text-main">
          {displayName}
        </span>
        {account.auto_relaunch && (
          <span
            title="Auto-relaunch enabled"
            className="inline-flex shrink-0 items-center gap-1 text-xs text-dim"
          >
            <RotateCw className="h-3 w-3" />
            auto
          </span>
        )}
        {health && (!health.valid || health.is_banned) && (
          <span
            title={health.error || "Account issue"}
            className="inline-flex shrink-0 items-center gap-1.5 text-xs text-[#e07a7a]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-bad" />
            {health.is_banned ? "banned" : "expired"}
          </span>
        )}
      </div>
      {!hideUsername && (
        <div className="truncate font-mono text-xs text-muted">
          @{account.username}
        </div>
      )}
    </div>
  );

  const statusText = showPresence
    ? presence?.last_location
      ? `${PresenceLabel[pType]} · ${presence.last_location}`
      : PresenceLabel[pType]
    : "Hidden";

  if (viewMode === "grid") {
    return (
      <div
        onClick={onSelect}
        {...dragProps}
        className={cn(
          "group flex cursor-pointer flex-col justify-between gap-3 rounded-lg border p-3.5 transition-colors",
          dragOver
            ? "border-line-strong bg-active"
            : selected
            ? "border-line-strong bg-active"
            : "border-line bg-panel hover:bg-elevated"
        )}
      >
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-3">
            {onToggleCheck && (
              <div onClick={(e) => e.stopPropagation()}>
                <Checkbox checked={checked} onCheckedChange={onToggleCheck} />
              </div>
            )}
            {avatar}
            <div className="min-w-0">
              <div className="truncate text-[14px] font-medium text-main">
                {displayName}
              </div>
              {!hideUsername && (
                <div className="truncate font-mono text-xs text-muted">
                  @{account.username}
                </div>
              )}
            </div>
          </div>
          {actionMenu}
        </div>

        <div className="flex items-center justify-between gap-2 text-[13px]">
          <div className="flex min-w-0 items-center gap-2 text-dim">
            {showPresence && (
              <span
                className={cn(
                  "h-1.5 w-1.5 shrink-0 rounded-full",
                  presenceDotColor[pType]
                )}
              />
            )}
            <span className="truncate">{statusText}</span>
          </div>
          <span className="shrink-0 font-mono text-[13px] tabular-nums text-main">
            {robux === null ? "—" : `R$ ${robux.toLocaleString()}`}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line pt-2.5">
          <span className="truncate text-xs text-muted">
            {account.saved_place_id
              ? `Place ${account.saved_place_id}`
              : account.group}
          </span>
          <div className="flex items-center gap-1">
            <Tooltip label="Open browser" side="top">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenBrowser();
                }}
                aria-label="Open browser"
              >
                <Globe className="h-3.5 w-3.5" />
              </Button>
            </Tooltip>
            <Button
              variant="secondary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onLaunch();
              }}
            >
              <Play className="h-3 w-3" />
              Launch
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <TableRow
      onClick={onSelect}
      data-selected={selected}
      {...dragProps}
      className={cn("group h-[56px] cursor-pointer", dragOver && "bg-active")}
    >
      <TableCell className="w-10 pr-1" onClick={(e) => e.stopPropagation()}>
        {onToggleCheck && (
          <Checkbox
            checked={checked}
            onCheckedChange={onToggleCheck}
            aria-label={`Select ${account.username}`}
          />
        )}
      </TableCell>

      <TableCell className="min-w-[220px]">
        <div className="flex items-center gap-3">
          {avatar}
          {nameBlock}
        </div>
      </TableCell>

      <TableCell className="max-w-[230px]">
        <div className="flex items-center gap-2 text-[13px] text-dim">
          {showPresence && (
            <span
              className={cn(
                "h-1.5 w-1.5 shrink-0 rounded-full",
                presenceDotColor[pType]
              )}
            />
          )}
          <span className="truncate">{statusText}</span>
        </div>
      </TableCell>

      <TableCell className="hidden w-[130px] truncate text-[13px] text-muted lg:table-cell">
        {account.group}
      </TableCell>

      <TableCell className="w-[112px] whitespace-nowrap text-right font-mono text-[13.5px] tabular-nums text-main">
        {robux === null ? "—" : `R$ ${robux.toLocaleString()}`}
      </TableCell>

      <TableCell className="w-[140px] whitespace-nowrap text-right">
        <div className="inline-flex items-center justify-end gap-1 opacity-80 transition-opacity group-hover:opacity-100">
          <Button
            variant="ghost"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              onLaunch();
            }}
            className="text-main"
          >
            <Play className="h-3 w-3" />
            Launch
          </Button>
          <Tooltip label="Open browser" side="top">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Open browser"
              onClick={(e) => {
                e.stopPropagation();
                onOpenBrowser();
              }}
            >
              <Globe className="h-4 w-4" />
            </Button>
          </Tooltip>
          {actionMenu}
        </div>
      </TableCell>
    </TableRow>
  );
}
