import { useSyncExternalStore } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { isTauriRuntime } from "./tauri";
import { toast } from "../toast";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "ready"
  | "up-to-date"
  | "error";

type Snapshot = {
  status: UpdateStatus;
  currentVersion: string;
  newVersion: string;
  downloadProgress: number | null;
  update: Update | null;
};

let snapshot: Snapshot = {
  status: "idle",
  currentVersion: __APP_VERSION__,
  newVersion: "",
  downloadProgress: null,
  update: null,
};
const listeners = new Set<() => void>();
let request: Promise<void> | null = null;
let startupCheckStarted = false;

function notify() {
  listeners.forEach((listener) => listener());
}

function setSnapshot(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next };
  notify();
}

export function getUpdateSnapshot() {
  return snapshot;
}

export function useAppUpdater() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getUpdateSnapshot,
    getUpdateSnapshot,
  );
}

export function useUpdateStatus() {
  return useAppUpdater().status;
}

export function isUpdateBusy(status: UpdateStatus) {
  return status === "checking" || status === "downloading";
}

export function requestUpdateCheck() {
  void checkForUpdates(true);
}

export async function checkForUpdates(manual = false) {
  if (request || isUpdateBusy(snapshot.status)) return request;
  if (!isTauriRuntime()) {
    if (manual) toast("Check for updates in the installed desktop app.", "err");
    return;
  }

  request = (async () => {
    setSnapshot({ status: "checking" });
    try {
      const currentVersion = await getVersion().catch(() => snapshot.currentVersion);
      const result = await check({ timeout: 15000 });
      if (snapshot.update && snapshot.update !== result) {
        await snapshot.update.close().catch(() => {});
      }
      setSnapshot({
        currentVersion,
        update: result,
        newVersion: result?.version ?? "",
        downloadProgress: null,
        status: result ? "available" : manual ? "up-to-date" : "idle",
      });
      if (!result && manual) toast("You're up to date");
    } catch (error) {
      console.error("Update check failed:", error);
      setSnapshot({ status: manual ? "error" : "idle" });
      if (manual) toast("Couldn't check for updates. Please try again later.", "err");
    } finally {
      request = null;
    }
  })();
  return request;
}

export function startStartupUpdateCheck() {
  if (startupCheckStarted) return;
  startupCheckStarted = true;
  void checkForUpdates(false);
}

export async function downloadAndInstallUpdate() {
  const update = snapshot.update;
  if (!update || isUpdateBusy(snapshot.status)) return;
  setSnapshot({ status: "downloading", downloadProgress: null });
  let total = 0;
  let received = 0;
  try {
    await update.downloadAndInstall((event) => {
      if (event.event === "Started") total = event.data.contentLength ?? 0;
      if (event.event === "Progress") {
        received += event.data.chunkLength;
        setSnapshot({
          downloadProgress:
            total > 0 ? Math.min(100, Math.round((received / total) * 100)) : null,
        });
      }
    });
    setSnapshot({ status: "ready", downloadProgress: 100 });
  } catch (error) {
    console.error("Update download/install failed:", error);
    setSnapshot({ status: "error" });
  }
}

export function dismissUpdate() {
  const update = snapshot.update;
  setSnapshot({ status: "idle", update: null, newVersion: "", downloadProgress: null });
  void update?.close().catch(() => {});
}

export function restartForUpdate() {
  return relaunch();
}
