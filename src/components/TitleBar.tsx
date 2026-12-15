import { useEffect, useState } from "react";
import { Copy, Minus, Search, Settings, Square, X } from "lucide-react";
import { useAppVersion } from "../lib/version";
import {
  isWindowMaximized,
  windowClose,
  windowMinimize,
  windowToggleMaximize,
} from "../lib/tauri";

export default function TitleBar({
  onOpenCommand,
  activeClientsCount,
  onGoClients,
  onOpenSettings,
}: {
  onOpenCommand: () => void;
  activeClientsCount: number;
  onGoClients: () => void;
  onOpenSettings: () => void;
}) {
  const appVersion = useAppVersion();
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    isWindowMaximized().then(setMaximized);
  }, []);

  async function handleMaximize() {
    windowToggleMaximize();
    setTimeout(() => {
      isWindowMaximized().then(setMaximized);
    }, 60);
  }

  return (
    <div className="shrink-0 bg-base">
      <header
        data-tauri-drag-region
        className="flex h-8 items-center justify-between pl-3.5"
      >
        <div className="flex items-center gap-2" data-tauri-drag-region>
          <img
            src="/altis-mark.png"
            alt=""
            className="h-3.5 w-3.5 shrink-0 object-contain"
            draggable={false}
          />
          <span
            data-tauri-drag-region
            className="text-[12.5px] font-medium text-dim"
          >
            Altis · Account Manager
          </span>
        </div>

        <div className="no-drag flex h-full items-center">
          <button
            type="button"
            aria-label="Minimize"
            onClick={windowMinimize}
            className="inline-flex h-full w-11 cursor-pointer items-center justify-center text-dim transition-colors hover:bg-white/[0.06] hover:text-main"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={maximized ? "Restore" : "Maximize"}
            onClick={handleMaximize}
            className="inline-flex h-full w-11 cursor-pointer items-center justify-center text-dim transition-colors hover:bg-white/[0.06] hover:text-main"
          >
            {maximized ? (
              <Copy className="h-3 w-3" />
            ) : (
              <Square className="h-3 w-3" />
            )}
          </button>
          <button
            type="button"
            aria-label="Close"
            onClick={windowClose}
            className="inline-flex h-full w-11 cursor-pointer items-center justify-center text-dim transition-colors hover:bg-[#c42b1c] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      <div className="relative flex h-[52px] items-center justify-between border-b border-line px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-line-strong bg-elevated">
            <img
              src="/altis-mark.png"
              alt="Altis"
              className="h-5 w-5 object-contain"
              draggable={false}
            />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-[16px] font-semibold tracking-tight text-main">
              Altis
            </span>
            <span className="font-mono text-xs text-muted">{appVersion}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenCommand}
          className="absolute left-1/2 flex w-[260px] -translate-x-1/2 cursor-pointer items-center justify-between border-b border-line-strong pb-1.5 text-[13.5px] text-dim transition-colors hover:border-white/30 hover:text-main md:w-[340px]"
        >
          <span className="flex items-center gap-2.5 truncate">
            <Search className="h-4 w-4 shrink-0 text-dim" />
            <span className="truncate">
              Search accounts, games, commands...
            </span>
          </span>
          <kbd className="ml-3 shrink-0 font-mono text-xs text-muted">
            Ctrl+K
          </kbd>
        </button>

        <div className="flex items-center gap-3">
          {activeClientsCount > 0 && (
            <button
              type="button"
              onClick={onGoClients}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-[13px] text-dim transition-colors hover:bg-elevated hover:text-main"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-good/85" />
              <span className="tabular-nums">{activeClientsCount} running</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[13px] text-dim transition-colors hover:bg-elevated hover:text-main"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
}
