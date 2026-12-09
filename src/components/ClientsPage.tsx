import { useCallback, useEffect, useState } from "react";
import {
  Grid2x2,
  Layers,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  X,
} from "lucide-react";
import { api } from "../api";
import { toast } from "../toast";
import { Button } from "./ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";
import type { ActiveClient } from "../types";

function fmtMem(c: ActiveClient): string {
  if (c.memory_mb >= 1) return `${c.memory_mb.toLocaleString()} MB`;
  if (c.memory_kb > 0) return `${c.memory_kb.toLocaleString()} KB`;
  return "0 KB";
}

export default function ClientsPage({
  onCountChange,
}: {
  onCountChange?: (count: number) => void;
}) {
  const [clients, setClients] = useState<ActiveClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const list = await api.listActiveClients();
      setClients(list);
      onCountChange?.(list.length);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!autoRefresh) return;
    const t = setInterval(refresh, 3000);
    return () => clearInterval(t);
  }, [autoRefresh, refresh]);

  async function kill(pid: number) {
    try {
      await api.killClient(pid);
      toast(`Closed PID ${pid}`);
      refresh();
    } catch (e) {
      toast(String(e), "err");
    }
  }

  async function arrange(action: "tile" | "cascade" | "minimize_all") {
    try {
      const count = await api.arrangeClientWindows(action);
      toast(
        count
          ? `Arranged ${count} window(s)`
          : "No visible Roblox windows found",
        count ? "ok" : "err"
      );
    } catch (e) {
      toast(String(e), "err");
    }
  }

  const totalRam = clients.reduce((sum, c) => sum + c.memory_mb, 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4 border-b border-line bg-base px-6 pb-4 pt-5">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-main leading-tight">
            Active Clients
          </h1>
          <p className="mt-0.5 text-[13px] text-dim">
            <span className="font-mono tabular-nums text-main">
              {clients.length}
            </span>{" "}
            running ·{" "}
            <span className="font-mono tabular-nums text-main">
              {totalRam.toLocaleString()} MB
            </span>{" "}
            total memory
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => arrange("tile")}
            disabled={clients.length === 0}
          >
            <Grid2x2 className="h-4 w-4" />
            Tile
          </Button>
          <Button
            variant="outline"
            onClick={() => arrange("cascade")}
            disabled={clients.length === 0}
          >
            <Layers className="h-4 w-4" />
            Cascade
          </Button>
          <Button
            variant="outline"
            onClick={() => arrange("minimize_all")}
            disabled={clients.length === 0}
          >
            <Minimize2 className="h-4 w-4" />
            Minimize All
          </Button>

          <Button
            variant="outline"
            onClick={() => setAutoRefresh((v) => !v)}
            className={autoRefresh ? "text-main" : "text-dim"}
          >
            {autoRefresh ? (
              <Play className="h-3.5 w-3.5 text-good/85" />
            ) : (
              <Pause className="h-3.5 w-3.5" />
            )}
            {autoRefresh ? "Live 3s" : "Paused"}
          </Button>

          <Button variant="default" onClick={refresh}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto bg-base px-2">
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-dim">
            Scanning processes...
          </div>
        ) : clients.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-6 text-center">
            <p className="text-[15px] font-medium text-main">
              No active Roblox clients detected
            </p>
            <p className="text-[13px] text-dim">
              Launch an account to monitor RAM, CPU, and manage client windows.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Client / Account</TableHead>
                <TableHead className="w-[100px]">PID</TableHead>
                <TableHead>Window Title</TableHead>
                <TableHead className="w-[110px] text-right">Memory</TableHead>
                <TableHead className="w-[90px] text-right">CPU</TableHead>
                <TableHead className="w-[90px] text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.map((c) => {
                const isStub = c.memory_kb < 5120 && !c.window_title;
                return (
                  <TableRow key={c.pid} className="h-[52px]">
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            isStub ? "bg-muted" : "bg-good/85"
                          }`}
                        />
                        <span className="truncate text-[14px] font-medium text-main">
                          {c.username ?? c.name}
                        </span>
                        {isStub && (
                          <span className="text-xs text-muted">idle</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-[13px] tabular-nums text-dim">
                      {c.pid}
                    </TableCell>
                    <TableCell className="max-w-[280px] truncate text-[13px] text-dim">
                      {c.window_title ||
                        (c.username ? c.name : "No active window")}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[13.5px] tabular-nums text-main">
                      {fmtMem(c)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-[13px] tabular-nums text-dim">
                      {c.cpu_percent.toFixed(1)}%
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => kill(c.pid)}
                      >
                        <X className="h-3.5 w-3.5" />
                        Kill
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  );
}
