import { useSyncExternalStore } from "react";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "installing"
  | "ready"
  | "error";

let status: UpdateStatus = "idle";
const listeners = new Set<() => void>();

export function getUpdateStatus() {
  return status;
}

export function setUpdateStatus(next: UpdateStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((listener) => listener());
}

export function isUpdateBusy(value: UpdateStatus) {
  return (
    value === "checking" || value === "downloading" || value === "installing"
  );
}

export function requestUpdateCheck() {
  if (!isUpdateBusy(status))
    window.dispatchEvent(new Event("altis:check-updates"));
}

export function useUpdateStatus() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getUpdateStatus,
    getUpdateStatus,
  );
}
