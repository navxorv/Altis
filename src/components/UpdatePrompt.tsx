import { useEffect, useState } from "react";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { isTauriRuntime } from "../lib/tauri";
import { toast } from "../toast";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

type Phase = "available" | "downloading" | "ready" | "error";

export default function UpdatePrompt() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [phase, setPhase] = useState<Phase>("available");
  const [pct, setPct] = useState(0);

  async function runCheck(manual: boolean) {
    if (!isTauriRuntime()) {
      if (manual) toast("You're on the latest version");
      return;
    }
    try {
      const u = await check();
      if (u) {
        setUpdate(u);
        setPhase("available");
      } else if (manual) {
        toast("You're on the latest version");
      }
    } catch (e) {
      if (manual) toast(`Update check failed: ${e}`, "err");
    }
  }

  useEffect(() => {
    runCheck(false);
    const onManual = () => runCheck(true);
    window.addEventListener("altis:check-updates", onManual);
    return () => window.removeEventListener("altis:check-updates", onManual);
  }, []);

  async function install() {
    if (!update) return;
    setPhase("downloading");
    let total = 0;
    let got = 0;
    try {
      await update.downloadAndInstall((e) => {
        if (e.event === "Started") total = e.data.contentLength ?? 0;
        else if (e.event === "Progress") {
          got += e.data.chunkLength;
          if (total) setPct(Math.min(100, Math.round((got / total) * 100)));
        } else if (e.event === "Finished") setPct(100);
      });
      setPhase("ready");
    } catch (e) {
      toast(`Update failed: ${e}`, "err");
      setPhase("error");
    }
  }

  if (!update) return null;

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && phase !== "downloading" && setUpdate(null)}
    >
      <DialogContent className="max-w-[380px]">
        <DialogHeader>
          <DialogTitle>Update available</DialogTitle>
        </DialogHeader>

        <p className="text-xs text-main">
          Version <span className="font-semibold">{update.version}</span> is
          available{" "}
          <span className="text-dim">(you have {update.currentVersion})</span>.
        </p>

        {update.body && (
          <pre className="selectable mt-3 max-h-32 overflow-y-auto whitespace-pre-wrap rounded-md border border-line bg-darker p-2.5 font-mono text-[11px] leading-relaxed text-dim">
            {update.body}
          </pre>
        )}

        {phase === "downloading" && (
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-[11px] text-dim">
              <span>Downloading...</span>
              <span className="font-mono tabular-nums">{pct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-darker">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex justify-end gap-2">
          {phase === "ready" ? (
            <Button variant="primary" onClick={() => relaunch()}>
              Restart to apply
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                onClick={() => setUpdate(null)}
                disabled={phase === "downloading"}
              >
                Later
              </Button>
              <Button
                variant="primary"
                onClick={install}
                disabled={phase === "downloading"}
              >
                {phase === "downloading" ? "Updating..." : "Update now"}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
