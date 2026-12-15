import { useEffect, useState } from "react";
import { useAppUpdater, startStartupUpdateCheck, isUpdateBusy, checkForUpdates, downloadAndInstallUpdate, dismissUpdate, restartForUpdate } from "../lib/updateStatus";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog";

export default function UpdatePrompt() {
  const { status, currentVersion, newVersion, downloadProgress, update } = useAppUpdater();
  const [open, setOpen] = useState(false);
  const [restartError, setRestartError] = useState("");

  useEffect(() => {
    startStartupUpdateCheck();
  }, []);

  useEffect(() => {
    if (status === "available" || status === "ready") setOpen(true);
    if (status === "idle" || status === "up-to-date") setOpen(false);
  }, [status]);

  function dismiss() {
    if (isUpdateBusy(status)) return;
    setOpen(false);
    dismissUpdate();
  }

  async function restart() {
    try {
      await restartForUpdate();
    } catch (error) {
      console.error("Update restart failed:", error);
      setRestartError("Restart Altis to finish updating.");
    }
  }

  if (!open || !update) return null;
  const busy = isUpdateBusy(status);
  const percent = downloadProgress ?? 0;

  return (
    <Dialog open onOpenChange={(value) => !value && dismiss()}>
      <DialogContent className="max-w-[400px]" hideClose={busy}>
        <DialogHeader>
          <DialogTitle>
            {status === "ready" ? "Update ready" : `Update v${newVersion} is available`}
          </DialogTitle>
          <DialogDescription>
            {status === "ready"
              ? "Restart Altis to finish updating."
              : `You're running v${currentVersion}.`}
          </DialogDescription>
        </DialogHeader>

        {update.body && status === "available" && (
          <pre className="selectable max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md border border-line bg-darker p-2.5 font-sans text-xs leading-relaxed text-dim">
            {update.body}
          </pre>
        )}

        {status === "downloading" && (
          <div className="mt-3" role="status" aria-live="polite">
            <div className="mb-1 flex justify-between text-xs text-dim">
              <span>Downloading update... {downloadProgress === null ? "" : `${percent}%`}</span>
            </div>
            <div role="progressbar" aria-label="Update download" aria-valuemin={0} aria-valuemax={100} aria-valuenow={downloadProgress ?? undefined} className="h-1.5 overflow-hidden rounded-full bg-darker">
              <div className={`h-full rounded-full bg-accent transition-all motion-reduce:transition-none ${downloadProgress === null ? "w-1/3 animate-pulse motion-reduce:animate-none" : ""}`} style={downloadProgress === null ? undefined : { width: `${percent}%` }} />
            </div>
          </div>
        )}

        {(restartError || status === "error") && restartError && <p role="alert" className="mt-3 text-xs text-bad">{restartError}</p>}
        <div className="mt-4 flex justify-end gap-2">
          {status === "ready" ? (
            <Button variant="primary" onClick={restart}>Restart now</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={dismiss} disabled={busy}>Later</Button>
              <Button variant="primary" onClick={() => void (status === "error" ? checkForUpdates(true) : downloadAndInstallUpdate())} disabled={busy}>
                {status === "downloading" ? "Downloading..." : status === "error" ? "Try again" : "Update now"}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
