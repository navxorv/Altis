import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

export type ToastKind = "ok" | "err";
interface Toast {
  id: number;
  msg: string;
  kind: ToastKind;
}

let listeners: Array<(t: Toast) => void> = [];
let counter = 0;

export function toast(msg: string, kind: ToastKind = "ok") {
  const t = { id: ++counter, msg, kind };
  listeners.forEach((l) => l(t));
}

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);

  useEffect(() => {
    const on = (t: Toast) => {
      setItems((prev) => [...prev.slice(-3), t]);
      setTimeout(
        () => setItems((prev) => prev.filter((x) => x.id !== t.id)),
        3000
      );
    };
    listeners.push(on);
    return () => {
      listeners = listeners.filter((l) => l !== on);
    };
  }, []);

  if (!items.length) return null;

  return (
    <div className="pointer-events-none fixed bottom-9 right-4 z-[200] flex flex-col items-end gap-1.5">
      {items.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium ${
            t.kind === "err"
              ? "border-bad/35 bg-[#1e1516] text-[#e59898]"
              : "border-line-strong bg-panel text-main"
          }`}
        >
          {t.kind === "err" ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-bad" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-good/80" />
          )}
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}
