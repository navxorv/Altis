import { getVersion } from "@tauri-apps/api/app";
import { useSyncExternalStore } from "react";

let version = __APP_VERSION__;
let loading = false;
const listeners = new Set<() => void>();

export function getAppVersion() {
  return version;
}

export function loadAppVersion() {
  if (loading) return;
  loading = true;
  getVersion()
    .then((next) => {
      if (next && next !== version) {
        version = next;
        listeners.forEach((listener) => listener());
      }
    })
    .catch(() => {})
    .finally(() => {
      loading = false;
    });
}

export function useAppVersion() {
  loadAppVersion();
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getAppVersion,
    getAppVersion,
  );
}

export const APP_VERSION = __APP_VERSION__;
