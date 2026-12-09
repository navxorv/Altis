import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Send, Trash2 } from "lucide-react";
import { api } from "../api";
import { safeListen } from "../lib/tauri";
import { toast } from "../toast";
import { cn } from "../lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import type { LogEntry } from "../types";

const levelColor: Record<string, string> = {
  info: "text-dim",
  warn: "text-warn",
  error: "text-[#e59898]",
};

export default function LogsPage({ webhookUrl }: { webhookUrl?: string }) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [level, setLevel] = useState<"all" | "info" | "warn" | "error">("all");
  const [search, setSearch] = useState("");
  const [testing, setTesting] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getLogs().then(setLogs).catch(() => {});
    const un = safeListen<LogEntry>("app-log", (payload) => {
      setLogs((prev) => [...prev.slice(-499), payload]);
    });
    return () => {
      un.then((f) => f());
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs.length]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return logs.filter((l) => {
      if (level !== "all" && l.level !== level) return false;
      if (
        q &&
        !l.message.toLowerCase().includes(q) &&
        !l.source.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, level, search]);

  async function clear() {
    await api.clearLogs();
    setLogs([]);
    toast("Logs cleared");
  }

  async function testWebhook() {
    if (!webhookUrl?.trim()) {
      toast("Set a Discord Webhook URL in Settings first", "err");
      return;
    }
    setTesting(true);
    try {
      await api.testWebhook(webhookUrl);
      toast("Webhook test sent");
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4 border-b border-line bg-base px-6 pb-4 pt-5">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-main leading-tight">
            Activity Logs
          </h1>
          <p className="mt-0.5 text-[13px] text-dim">
            Launches, auto-relauncher events, watcher checks, and webhooks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={testWebhook} disabled={testing}>
            <Send className="h-4 w-4" />
            {testing ? "Sending..." : "Test Webhook"}
          </Button>
          <Button variant="outline" onClick={clear}>
            <Trash2 className="h-4 w-4" />
            Clear
          </Button>
        </div>
      </div>

      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-panel px-6">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter logs by source or message..."
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-3">
          {(["all", "info", "warn", "error"] as const).map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => setLevel(lv)}
              className={cn(
                "cursor-pointer border-b-2 pb-1 text-[13px] font-medium capitalize transition-colors",
                level === lv
                  ? "border-main text-main"
                  : "border-transparent text-dim hover:text-main"
              )}
            >
              {lv}
            </button>
          ))}
        </div>
      </div>

      <div className="selectable min-h-0 flex-1 overflow-y-auto bg-darker p-5 font-mono text-[12.5px] leading-relaxed">
        {filtered.length === 0 ? (
          <div className="flex h-full items-center justify-center font-sans text-sm text-dim">
            No activity logs recorded.
          </div>
        ) : (
          <div className="space-y-1">
            {filtered.map((entry) => (
              <div
                key={entry.id}
                className="flex items-baseline gap-3 rounded px-2 py-1 hover:bg-white/[0.03]"
              >
                <span className="shrink-0 text-xs tabular-nums text-muted">
                  {entry.timestamp}
                </span>
                <span
                  className={cn(
                    "w-12 shrink-0 text-xs font-medium uppercase",
                    levelColor[entry.level] ?? "text-dim"
                  )}
                >
                  {entry.level}
                </span>
                <span className="w-24 shrink-0 truncate text-xs text-dim">
                  [{entry.source}]
                </span>
                <span className="min-w-0 flex-1 break-words text-main">
                  {entry.message}
                </span>
              </div>
            ))}
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
