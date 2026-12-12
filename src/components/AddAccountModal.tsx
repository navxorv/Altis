import { useEffect, useRef, useState } from "react";
import BulkLoginTab from "./BulkLoginTab";
import { Copy, FileUp, Globe, KeyRound, Loader2 } from "lucide-react";
import { api } from "../api";
import { toast } from "../toast";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Textarea } from "./ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import type { AccountView, QuickLoginSession } from "../types";

type Tab = "quick" | "browser" | "cookie" | "bulk" | "bulk-login";

export default function AddAccountModal({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: (a: AccountView) => void;
}) {
  const [tab, setTab] = useState<Tab>("quick");

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[480px] overflow-hidden p-0">
        <DialogHeader className="mb-0 border-b border-line bg-panel px-4 py-2.5">
          <DialogTitle>Add Account</DialogTitle>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as Tab)}
          className="flex flex-col"
        >
          <TabsList className="bg-panel px-4">
            <TabsTrigger value="quick">Quick Log In</TabsTrigger>
            <TabsTrigger value="browser">Browser</TabsTrigger>
            <TabsTrigger value="cookie">Cookie</TabsTrigger>
            <TabsTrigger value="bulk">Bulk Import</TabsTrigger>
            <TabsTrigger value="bulk-login">Bulk Login</TabsTrigger>
          </TabsList>

          <div className="p-4">
            <TabsContent value="quick">
              <QuickTab onAdded={onAdded} onClose={onClose} />
            </TabsContent>
            <TabsContent value="browser">
              <BrowserTab onAdded={onAdded} onClose={onClose} />
            </TabsContent>
            <TabsContent value="cookie">
              <CookieTab onAdded={onAdded} onClose={onClose} />
            </TabsContent>
            <TabsContent value="bulk">
              <BulkTab onAdded={onAdded} onClose={onClose} />
            </TabsContent>
            <TabsContent value="bulk-login">
              <BulkLoginTab onAdded={onAdded} onClose={onClose} />
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function QuickTab({
  onAdded,
  onClose,
}: {
  onAdded: (a: AccountView) => void;
  onClose: () => void;
}) {
  const [session, setSession] = useState<QuickLoginSession | null>(null);
  const [status, setStatus] = useState("Generating code...");
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);

  function stopPoll() {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
  }

  async function start() {
    stopPoll();
    setBusy(true);
    setStatus("Generating code...");
    try {
      const s = await api.quickLoginCreate();
      setSession(s);
      setStatus("Waiting for approval in Roblox app/browser...");
      timer.current = window.setInterval(async () => {
        try {
          const res = await api.quickLoginPoll(s.code, s.private_key);
          if (res.status === "UserLinked") {
            setStatus("Code linked. Tap Confirm on your device...");
          } else if (res.status === "Validated" && res.account) {
            stopPoll();
            toast(`Added ${res.account.username}`);
            onAdded(res.account);
            onClose();
          } else if (res.status === "Cancelled" || res.status === "Expired") {
            stopPoll();
            setStatus(`Session ${res.status.toLowerCase()}. Generate a new code.`);
          }
        } catch {
          /* keep polling */
        }
      }, 2500);
    } catch (e) {
      setStatus(String(e));
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    start();
    return () => stopPoll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-line bg-panel p-4 text-center">
        <div className="text-[11px] text-dim">
          Enter this code in Roblox &rarr; Settings &rarr; Quick Log In
        </div>
        <div className="my-3 flex items-center justify-center gap-2.5">
          <span className="selectable font-mono text-3xl font-semibold tracking-[0.26em] text-main">
            {session ? session.code : "------"}
          </span>
          {session && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => {
                navigator.clipboard.writeText(session.code);
                toast("Code copied");
              }}
            >
              <Copy className="h-3 w-3" />
              Copy
            </Button>
          )}
        </div>
        <div className="flex items-center justify-center gap-2 text-xs text-dim">
          {session && <Loader2 className="h-3.5 w-3.5 animate-spin-slow" />}
          <span>{status}</span>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-dim">
        No password or captcha required. Approve from your phone or an already
        signed-in Roblox session.
      </p>

      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" onClick={start} disabled={busy}>
          New code
        </Button>
      </div>
    </div>
  );
}

function CookieTab({
  onAdded,
  onClose,
}: {
  onAdded: (a: AccountView) => void;
  onClose: () => void;
}) {
  const [cookie, setCookie] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!cookie.trim() || busy) return;
    setBusy(true);
    try {
      const acc = await api.addAccount(cookie.trim());
      toast(`Added ${acc.username}`);
      onAdded(acc);
      onClose();
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-main">
          <KeyRound className="h-3.5 w-3.5 text-dim" />
          .ROBLOSECURITY cookie
        </label>
        <Textarea
          autoFocus
          spellCheck={false}
          value={cookie}
          onChange={(e) => setCookie(e.target.value)}
          placeholder="_|WARNING:-DO-NOT-SHARE-THIS...."
          className="h-28 resize-none font-mono"
        />
      </div>
      <p className="text-xs text-dim">
        Validated against Roblox and stored AES-encrypted on this device.
      </p>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={submit}
          disabled={busy || !cookie.trim()}
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin-slow" />}
          {busy ? "Validating..." : "Add account"}
        </Button>
      </div>
    </div>
  );
}

function BulkTab({
  onAdded,
  onClose,
}: {
  onAdded: (a: AccountView) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((content) => {
      setText((prev) =>
        prev.trim() ? `${prev.trim()}\n${content}` : content
      );
      toast(`Loaded ${file.name}`);
    });
    e.target.value = "";
  }

  async function submit() {
    const cookies = text
      .split("\n")
      .map((c) => c.trim())
      .filter(Boolean);
    if (!cookies.length || busy) return;
    setBusy(true);
    try {
      const res = await api.addAccountsBulk(cookies);
      res.added.forEach(onAdded);
      toast(
        `Added ${res.added.length}${
          res.failed ? `, ${res.failed} failed` : ""
        }`,
        res.added.length ? "ok" : "err"
      );
      if (res.added.length) onClose();
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-main">
          Cookies or combo lines (one per line)
        </label>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.csv,.log"
          onChange={onFile}
          className="hidden"
        />
        <Button
          variant="outline"
          size="xs"
          onClick={() => fileRef.current?.click()}
        >
          <FileUp className="h-3 w-3" />
          Import .txt
        </Button>
      </div>
      <Textarea
        autoFocus
        spellCheck={false}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={
          "_|WARNING:-DO-NOT...\nusername:password:_|WARNING:-DO-NOT..."
        }
        className="h-36 resize-none font-mono"
      />
      <p className="text-xs text-dim">
        Supports plain cookies,{" "}
        <code className="font-mono text-main">user:pass:cookie</code>, and{" "}
        <code className="font-mono text-main">.ROBLOSECURITY=...</code> lines.
      </p>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={submit}
          disabled={busy || !text.trim()}
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin-slow" />}
          {busy ? "Importing..." : "Import"}
        </Button>
      </div>
    </div>
  );
}

function BrowserTab({
  onAdded,
  onClose,
}: {
  onAdded: (a: AccountView) => void;
  onClose: () => void;
}) {
  const [waiting, setWaiting] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
      api.closeLoginWindow().catch(() => {});
    };
  }, []);

  async function start() {
    try {
      await api.openLoginWindow();
      setWaiting(true);
      timer.current = window.setInterval(async () => {
        try {
          const acc = await api.checkLogin();
          if (acc) {
            if (timer.current) clearInterval(timer.current);
            toast(`Added ${acc.username}`);
            onAdded(acc);
            onClose();
          }
        } catch {
          /* keep polling */
        }
      }, 2000);
    } catch (e) {
      toast(String(e), "err");
    }
  }

  function cancel() {
    if (timer.current) clearInterval(timer.current);
    setWaiting(false);
    api.closeLoginWindow().catch(() => {});
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-line bg-panel p-3.5">
        <p className="text-xs leading-relaxed text-main">
          Opens a real Roblox login window. Sign in normally (including 2-step
          verification), and the account is captured automatically once
          authenticated.
        </p>
      </div>
      <p className="text-xs text-dim">
        Credentials are never intercepted; the session cookie is read only after
        login succeeds.
      </p>
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        {waiting ? (
          <Button variant="default" onClick={cancel}>
            <Loader2 className="h-3.5 w-3.5 animate-spin-slow" />
            Waiting for login...
          </Button>
        ) : (
          <Button variant="primary" onClick={start}>
            <Globe className="h-3.5 w-3.5" />
            Open Roblox login
          </Button>
        )}
      </div>
    </div>
  );
}
