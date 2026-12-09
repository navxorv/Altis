import { useEffect, useRef, useState } from "react";
import { Copy, Play, Power, Send, Terminal } from "lucide-react";
import { api } from "../api";
import { safeListen } from "../lib/tauri";
import { toast } from "../toast";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Input, Textarea } from "./ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import type { ConnectedAccount } from "../types";

type Tab = "control" | "help";

export default function ControlPanelModal({
  onClose,
  embedded = false,
}: {
  onClose: () => void;
  embedded?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("control");
  const [running, setRunning] = useState(false);
  const [port, setPort] = useState(5242);
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [placeId, setPlaceId] = useState("");
  const [jobId, setJobId] = useState("");
  const [command, setCommand] = useState("");
  const [script, setScript] = useState('print("Hello from Nexus!")');
  const [log, setLog] = useState<string[]>([]);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api
      .nexusStatus()
      .then((s) => {
        setRunning(s.running);
        setPort(s.port || 5242);
        setAccounts(s.accounts);
      })
      .catch(() => {});

    const unlisteners = [
      safeListen<ConnectedAccount[]>("nexus-accounts", setAccounts),
      safeListen<string>("nexus-log", (payload) =>
        setLog((prev) => [...prev.slice(-200), payload])
      ),
    ];
    return () => {
      unlisteners.forEach((p) => p.then((f) => f()));
    };
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo(0, logRef.current.scrollHeight);
  }, [log]);

  const targets = () => [...selected];

  async function toggleServer() {
    try {
      if (running) {
        await api.nexusStop();
        setRunning(false);
        toast("Nexus stopped");
      } else {
        await api.nexusStart(port);
        setRunning(true);
        toast(`Nexus listening on :${port}`);
      }
    } catch (e) {
      toast(String(e), "err");
    }
  }

  function toggleSel(name: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });
  }

  async function send(fn: () => Promise<number>, label: string) {
    try {
      const n = await fn();
      toast(
        n ? `${label} -> ${n} client(s)` : "No connected clients matched",
        n ? "ok" : "err"
      );
    } catch (e) {
      toast(String(e), "err");
    }
  }

  const content = (
    <Tabs
      value={tab}
      onValueChange={(v) => setTab(v as Tab)}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4 border-b border-line bg-base px-6 pb-3 pt-5">
        <div className="flex flex-wrap items-end gap-6">
          {embedded && (
            <div>
              <h1 className="text-[22px] font-semibold tracking-tight text-main leading-tight">
                Account Control
              </h1>
              <p className="mt-0.5 text-[13px] text-dim">
                Local Nexus WebSocket proxy for connected Roblox clients.
              </p>
            </div>
          )}
          <TabsList className="border-b-0">
            <TabsTrigger value="control">Control Panel</TabsTrigger>
            <TabsTrigger value="help">Nexus.lua Setup</TabsTrigger>
          </TabsList>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-2 text-[13px] text-dim">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                running ? "bg-good/85" : "bg-muted"
              }`}
            />
            {running ? "Listening" : "Stopped"}
          </span>
          <Input
            type="number"
            value={port}
            onChange={(e) => setPort(+e.target.value || 5242)}
            disabled={running}
            className="w-24 text-right font-mono"
          />
          <Button
            variant={running ? "destructive" : "primary"}
            onClick={toggleServer}
          >
            <Power className="h-3.5 w-3.5" />
            {running ? "Stop" : "Start"}
          </Button>
        </div>
      </div>

      <TabsContent
        value="control"
        className="flex min-h-0 flex-1 gap-4 overflow-hidden p-6"
      >
        <div className="flex w-60 shrink-0 flex-col overflow-hidden rounded-lg border border-line bg-panel">
          <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
            <span className="text-[13px] font-semibold text-main">
              Connected ({accounts.length})
            </span>
            <span className="text-xs text-dim">
              {selected.size === 0 ? "All" : `${selected.size} sel`}
            </span>
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
            {accounts.length === 0 ? (
              <div className="p-3 text-center text-xs text-dim">
                No clients connected. Load Nexus.lua in your executor.
              </div>
            ) : (
              accounts.map((a) => (
                <div
                  key={a.username}
                  onClick={() => toggleSel(a.username)}
                  className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 hover:bg-elevated"
                >
                  <div onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selected.has(a.username)}
                      onCheckedChange={() => toggleSel(a.username)}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-medium text-main">
                      {a.username}
                    </div>
                    <div className="truncate font-mono text-[11px] text-muted">
                      {a.job_id || "no job"}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="border-t border-line px-3.5 py-2 text-xs text-muted">
            None selected = broadcast all
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 overflow-hidden">
          <div className="flex gap-2">
            <Input
              value={placeId}
              onChange={(e) => setPlaceId(e.target.value.replace(/\D/g, ""))}
              placeholder="Place ID"
              className="w-32 shrink-0 font-mono"
            />
            <Input
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              placeholder="Job ID (optional)"
              className="min-w-0 flex-1 font-mono"
            />
            <Button
              variant="secondary"
              onClick={() =>
                send(
                  () =>
                    api.nexusTeleport(
                      targets(),
                      parseInt(placeId, 10) || 0,
                      jobId
                    ),
                  "Teleport"
                )
              }
            >
              Teleport
            </Button>
          </div>

          <div className="flex gap-2">
            <Input
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="Raw Nexus command..."
              className="min-w-0 flex-1 font-mono"
            />
            <Button
              variant="secondary"
              onClick={() =>
                send(() => api.nexusCommand(targets(), command), "Command")
              }
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </Button>
          </div>

          <div className="flex flex-col gap-2 rounded-lg border border-line bg-panel p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-[13px] font-medium text-main">
                <Terminal className="h-4 w-4 text-dim" />
                Lua Payload
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  send(() => api.nexusExecute(targets(), script), "Execute")
                }
              >
                <Play className="h-3 w-3" />
                Execute
              </Button>
            </div>
            <Textarea
              value={script}
              onChange={(e) => setScript(e.target.value)}
              spellCheck={false}
              className="h-28 resize-none bg-darker font-mono text-[13px]"
            />
          </div>

          <div
            ref={logRef}
            className="selectable min-h-[90px] flex-1 overflow-y-auto rounded-lg border border-line bg-darker p-3 font-mono text-xs leading-relaxed text-dim"
          >
            {log.length === 0 ? (
              <span className="text-muted">
                Logs from connected clients appear here...
              </span>
            ) : (
              log.map((l, i) => <div key={i}>{l}</div>)
            )}
          </div>
        </div>
      </TabsContent>

      <TabsContent value="help" className="min-h-0 flex-1 overflow-y-auto p-6">
        <HelpTab />
      </TabsContent>
    </Tabs>
  );

  if (embedded) return content;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[560px] max-w-[800px] flex-col p-0">
        <DialogHeader className="mb-0 border-b border-line px-5 py-3">
          <DialogTitle>Account Control (Nexus)</DialogTitle>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}

function HelpTab() {
  const [lua, setLua] = useState("");
  useEffect(() => {
    api.nexusLua().then(setLua).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <p className="text-[13px] leading-relaxed text-dim">
        Nexus is a local WebSocket proxy, not an executor. Start the server
        above, then run the script below in your executor while in-game.
      </p>
      <div className="flex items-center justify-between">
        <span className="font-mono text-[13px] font-medium text-main">
          Nexus.lua
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            navigator.clipboard.writeText(lua);
            toast("Nexus.lua copied");
          }}
        >
          <Copy className="h-3.5 w-3.5" />
          Copy script
        </Button>
      </div>
      <pre className="selectable max-h-[340px] overflow-auto rounded-lg border border-line bg-darker p-3.5 font-mono text-xs leading-relaxed text-dim">
        {lua}
      </pre>
    </div>
  );
}
