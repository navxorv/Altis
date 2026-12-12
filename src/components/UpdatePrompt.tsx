import { useEffect, useRef, useState } from "react";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { openUrl } from "@tauri-apps/plugin-opener";
import { isTauriRuntime } from "../lib/tauri";
import {
  getUpdateStatus,
  isUpdateBusy,
  setUpdateStatus,
  useUpdateStatus,
} from "../lib/updateStatus";
import { toast } from "../toast";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

export default function UpdatePrompt() {
  const phase = useUpdateStatus();
  const [open, setOpen] = useState(false);
  const [update, setUpdate] = useState<Update | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState("");
  const updateRef = useRef<Update | null>(null);
  const checkingRef = useRef(false);
  const installingRef = useRef(false);
  const downloadedRef = useRef(false);
  const mountedRef = useRef(true);
  const busy = isUpdateBusy(phase);

  function releaseUpdate() {
    const resource = updateRef.current;
    updateRef.current = null;
    downloadedRef.current = false;
    if (resource) resource.close().catch(() => {});
  }

  async function runCheck(manual: boolean) {
    if (
      checkingRef.current ||
      installingRef.current ||
      isUpdateBusy(getUpdateStatus())
    )
      return;
    if (!isTauriRuntime()) {
      if (manual) toast("Check for updates in the installed desktop app.");
      return;
    }
    if (updateRef.current) {
      setOpen(true);
      return;
    }
    checkingRef.current = true;
    setUpdateStatus("checking");
    setError("");
    try {
      const result = await check({ timeout: 15000 });
      if (!mountedRef.current) {
        if (result) await result.close();
        setUpdateStatus("idle");
        return;
      }
      if (result) {
        updateRef.current = result;
        downloadedRef.current = false;
        setUpdate(result);
        setOpen(true);
        setUpdateStatus("available");
      } else {
        setOpen(false);
        setUpdateStatus("idle");
        if (manual) toast("You're on the latest version");
      }
    } catch {
      if (mountedRef.current && manual) {
        setError(
          "Could not check for updates. Check your connection and try again, or download the installer from GitHub.",
        );
        setUpdateStatus("error");
        setOpen(true);
      } else {
        setUpdateStatus("idle");
      }
    } finally {
      checkingRef.current = false;
    }
  }

  useEffect(() => {
    mountedRef.current = true;
    runCheck(false);
    const onManual = () => {
      void runCheck(true);
    };
    window.addEventListener("altis:check-updates", onManual);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("altis:check-updates", onManual);
      if (!installingRef.current) releaseUpdate();
    };
  }, []);

  async function install() {
    const resource = updateRef.current;
    if (!resource || installingRef.current || checkingRef.current) return;
    installingRef.current = true;
    setError("");
    let total = 0;
    let received = 0;
    try {
      if (!downloadedRef.current) {
        setPct(null);
        setUpdateStatus("downloading");
        await resource.download(
          (event) => {
            if (!mountedRef.current) return;
            if (event.event === "Started")
              total = event.data.contentLength ?? 0;
            else if (event.event === "Progress") {
              received += event.data.chunkLength;
              if (total > 0)
                setPct(Math.min(100, Math.round((received / total) * 100)));
            } else if (event.event === "Finished") setPct(100);
          },
          { timeout: 300000 },
        );
        downloadedRef.current = true;
      }
      if (!mountedRef.current) return;
      setUpdateStatus("installing");
      await resource.install();
      if (mountedRef.current) setUpdateStatus("ready");
    } catch {
      if (mountedRef.current) {
        setError(
          downloadedRef.current
            ? "Could not start the installer. Try again, or download the installer from GitHub."
            : "Could not download and verify the update. Try again, or download the installer from GitHub.",
        );
        setUpdateStatus("error");
      }
    } finally {
      installingRef.current = false;
      if (!mountedRef.current) {
        releaseUpdate();
        setUpdateStatus("idle");
      }
    }
  }

  function dismiss() {
    if (isUpdateBusy(getUpdateStatus())) return;
    setOpen(false);
    setUpdate(null);
    setError("");
    releaseUpdate();
    setUpdateStatus("idle");
  }

  async function restart() {
    try {
      await relaunch();
    } catch {
      setError(
        "The update is installed. Close Altis and open it again to finish.",
      );
    }
  }

  async function openDownloads() {
    try {
      await openUrl("https://github.com/navxorv/Altis/releases/latest");
    } catch {
      setError(
        "Could not open your browser. Visit github.com/navxorv/Altis/releases/latest to download the installer.",
      );
    }
  }

  if (!open) return null;

  const title =
    phase === "ready"
      ? "Update installed"
      : phase === "installing"
        ? "Installing update"
        : !update
          ? "Check for updates"
          : "Update available";

  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value) dismiss();
      }}
    >
      <DialogContent className="max-w-[400px]" hideClose={busy}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {update
              ? `Altis ${update.version} · Installed: ${update.currentVersion}`
              : "Download and install the latest version of Altis."}
          </DialogDescription>
        </DialogHeader>

        {update?.body && (
          <pre className="selectable max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md border border-line bg-darker p-2.5 font-sans text-xs leading-relaxed text-dim">
            {update.body}
          </pre>
        )}

        {(phase === "downloading" || phase === "installing") && (
          <div className="mt-3" role="status" aria-live="polite">
            <div className="mb-1 flex justify-between text-xs text-dim">
              <span>
                {phase === "installing"
                  ? "Installing. Altis will close and reopen."
                  : "Downloading update..."}
              </span>
              {phase === "downloading" && pct !== null && (
                <span className="font-mono tabular-nums">{pct}%</span>
              )}
            </div>
            {phase === "downloading" && (
              <div
                role="progressbar"
                aria-label="Update download"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={pct ?? undefined}
                className="h-1.5 overflow-hidden rounded-full bg-darker"
              >
                <div
                  className={`h-full rounded-full bg-accent transition-all motion-reduce:transition-none ${pct === null ? "w-1/3 animate-pulse motion-reduce:animate-none" : ""}`}
                  style={pct === null ? undefined : { width: `${pct}%` }}
                />
              </div>
            )}
          </div>
        )}
        {phase === "ready" && (
          <p className="mt-3 text-xs text-dim">
            Restart Altis to finish updating.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-xs leading-relaxed text-bad">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          {phase === "ready" ? (
            <Button variant="primary" onClick={restart}>
              Restart Altis
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={dismiss} disabled={busy}>
                {update ? "Later" : "Close"}
              </Button>
              {error && (
                <Button
                  variant="outline"
                  onClick={openDownloads}
                  disabled={busy}
                >
                  Downloads
                </Button>
              )}
              <Button
                variant="primary"
                onClick={update ? install : () => runCheck(true)}
                disabled={busy}
              >
                {phase === "checking"
                  ? "Checking..."
                  : phase === "downloading"
                    ? "Downloading..."
                    : phase === "installing"
                      ? "Installing..."
                      : error
                        ? "Try again"
                        : "Update now"}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
