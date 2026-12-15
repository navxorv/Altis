import { RefreshCw } from "lucide-react";
import { useAppVersion } from "../lib/version";
import {
  isUpdateBusy,
  requestUpdateCheck,
  useUpdateStatus,
} from "../lib/updateStatus";
import GitHubStars from "./GitHubStars";
import type { AccountView, Settings } from "../types";

export default function StatusBar({
  selectedAccount,
  checkedCount,
  settings,
  onOpenSettings,
}: {
  selectedAccount: AccountView | null;
  checkedCount: number;
  settings: Settings | null;
  onOpenSettings: () => void;
}) {
  const appVersion = useAppVersion();
  const updateStatus = useUpdateStatus();
  const updateBusy = isUpdateBusy(updateStatus);
  const updateLabel =
    updateStatus === "checking"
      ? "Checking..."
      : updateStatus === "downloading"
        ? "Downloading..."
        : updateStatus === "available"
          ? "Update available"
          : updateStatus === "ready"
            ? "Restart to update"
            : "Check for updates";  return (
    <footer className="flex h-9 shrink-0 items-center justify-between border-t border-line bg-panel px-4 text-[12.5px] text-dim">
      <div className="flex min-w-0 items-center gap-4">
        <span className="truncate">
          {checkedCount > 0 ? (
            <>
              <span className="font-medium text-main">{checkedCount}</span>{" "}
              selected for batch
            </>
          ) : selectedAccount ? (
            <>
              Selected{" "}
              <span className="font-medium text-main">
                {selectedAccount.alias || selectedAccount.username}
              </span>
            </>
          ) : (
            "Ready"
          )}
        </span>

        {settings && (
          <div className="hidden items-center gap-3.5 border-l border-line pl-4 sm:flex">
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-main"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  settings.multi_roblox ? "bg-good/85" : "bg-muted"
                }`}
              />
              <span>Multi-Roblox</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-main"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  settings.watcher_enabled ? "bg-good/85" : "bg-muted"
                }`}
              />
              <span>Watcher</span>
            </button>

            {settings.fps_unlock && (
              <span className="font-mono text-xs tabular-nums text-dim">
                {settings.fps_value || 60} FPS
              </span>
            )}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-4">
        <button
          type="button"
          onClick={requestUpdateCheck}
          aria-label={updateLabel}
          disabled={updateBusy}
          className="inline-flex cursor-pointer items-center gap-1.5 text-dim transition-colors hover:text-main disabled:cursor-wait disabled:opacity-60"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${updateBusy ? "animate-spin motion-reduce:animate-none" : ""}`}
            aria-hidden="true"
          />
          <span role="status">{updateLabel}</span>
        </button>

        <GitHubStars />

        <span className="font-mono text-xs text-muted">v{appVersion}</span>
      </div>
    </footer>
  );
}
