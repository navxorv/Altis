import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { safeListen } from "./lib/tauri";
import { applyTheme } from "./theme";
import { Toaster, toast } from "./toast";
import AccountsPage from "./components/AccountsPage";
import AccountUtilitiesModal from "./components/AccountUtilitiesModal";
import AddAccountModal from "./components/AddAccountModal";
import ClientsPage from "./components/ClientsPage";
import CommandPalette from "./components/CommandPalette";
import ControlPanelModal from "./components/ControlPanelModal";
import DescriptionModal from "./components/DescriptionModal";
import LogsPage from "./components/LogsPage";
import MoveGroupModal from "./components/MoveGroupModal";
import SettingsModal from "./components/SettingsModal";
import Sidebar from "./components/Sidebar";
import StatusBar from "./components/StatusBar";
import TitleBar from "./components/TitleBar";
import UtilitiesModal from "./components/UtilitiesModal";
import VersionsExploitsPage from "./components/VersionsExploitsPage";
import { Button } from "./components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./components/ui/dialog";
import { TooltipProvider } from "./components/ui/tooltip";
import type {
  AccountHealth,
  AccountView,
  AppPage,
  GameInfo,
  PresenceView,
  Recent,
  Settings,
} from "./types";

const UpdatePrompt = lazy(() => import("./components/UpdatePrompt"));

export default function App() {
  const [page, setPage] = useState<AppPage>("accounts");
  const [commandOpen, setCommandOpen] = useState(false);

  const [accounts, setAccounts] = useState<AccountView[]>([]);
  const [loading, setLoading] = useState(true);
  const [presence, setPresence] = useState<Record<number, PresenceView>>({});
  const [avatars, setAvatars] = useState<Record<number, string>>({});
  const [health, setHealth] = useState<Record<number, AccountHealth>>({});
  const [checkingHealth, setCheckingHealth] = useState(false);

  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [batchLaunching, setBatchLaunching] = useState(false);
  const [launchMode, setLaunchMode] = useState<"game" | "home">("game");
  const [activeClientsCount, setActiveClientsCount] = useState(0);

  const [placeId, setPlaceId] = useState("");
  const [jobId, setJobId] = useState("");
  const [game, setGame] = useState<GameInfo | null>(null);
  const [gameLoading, setGameLoading] = useState(false);
  const [gameError, setGameError] = useState<string | null>(null);
  const [recents, setRecents] = useState<Recent[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [editingNotes, setEditingNotes] = useState<AccountView | null>(null);
  const [utilitiesFor, setUtilitiesFor] = useState<AccountView | null>(null);
  const [movingGroup, setMovingGroup] = useState<AccountView | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<AccountView | null>(null);

  useEffect(() => {
    api.getRecents().then(setRecents).catch(() => {});
    api
      .getSettings()
      .then((s) => {
        setSettings(s);
        applyTheme(s);
      })
      .catch(() => {});
    api
      .listAccounts()
      .then((a) => {
        setAccounts(a);
        if (a.length) setSelected(a[0].user_id);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (selected == null) return;
    const a = accounts.find((x) => x.user_id === selected);
    if (a && a.saved_place_id) {
      setPlaceId(String(a.saved_place_id));
      setJobId(a.saved_job_id ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  useEffect(() => {
    if (!/[^\d]/.test(placeId) && placeId) return;
    if (
      !placeId.includes("privateServerLinkCode") &&
      !placeId.includes("/games/")
    ) {
      return;
    }
    api
      .parseVipLink(placeId)
      .then((vip) => {
        if (vip) {
          setPlaceId(String(vip.place_id));
          setJobId(`privateServerLinkCode=${vip.link_code}`);
          toast("VIP link detected");
        }
      })
      .catch(() => {});
  }, [placeId]);

  const refreshPresence = useCallback(async () => {
    try {
      const list = await api.getPresences();
      const map: Record<number, PresenceView> = {};
      list.forEach((p) => (map[p.user_id] = p));
      setPresence(map);
    } catch {
      /* ignore */
    }
  }, []);

  const refreshAvatars = useCallback(async () => {
    try {
      const list = await api.getThumbnails();
      const map: Record<number, string> = {};
      list.forEach((t) => (map[t.user_id] = t.image_url));
      setAvatars(map);
    } catch {
      /* ignore */
    }
  }, []);

  const refreshAll = useCallback(() => {
    if (settings?.show_presence !== false) refreshPresence();
    if (!settings?.disable_images) refreshAvatars();
  }, [settings, refreshPresence, refreshAvatars]);

  useEffect(() => {
    if (!accounts.length) return;
    refreshAll();
    const rate = (settings?.presence_rate ?? 60) * 1000;
    const t = setInterval(refreshAll, rate);
    return () => clearInterval(t);
  }, [accounts.length, settings, refreshAll]);

  useEffect(() => {
    const id = parseInt(placeId, 10);
    if (!id || placeId.length < 3) {
      setGame(null);
      setGameError(null);
      setGameLoading(false);
      return;
    }
    let alive = true;
    setGameLoading(true);
    setGameError(null);
    const t = setTimeout(async () => {
      try {
        const info = await api.getGameInfo(id);
        if (alive) setGame(info);
      } catch {
        if (alive) {
          setGame(null);
          setGameError("Couldn't find that Place ID");
        }
      } finally {
        if (alive) setGameLoading(false);
      }
    }, 450);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [placeId]);

  useEffect(() => {
    const un = safeListen<number>("webview-game-picked", (pickedId) => {
      const nextId = String(pickedId);
      setLaunchMode("game");
      setPlaceId((prev) => {
        if (prev !== nextId) setJobId("");
        return nextId;
      });
      toast(`Picked Place ${nextId}`);
    });
    return () => {
      un.then((f) => f());
    };
  }, []);

  useEffect(() => {
    const poll = () => {
      api
        .listActiveClients()
        .then((list) => setActiveClientsCount(list.length))
        .catch(() => {});
    };
    poll();
    const t = setInterval(poll, 5000);
    return () => clearInterval(t);
  }, []);

  async function launch(userId: number) {
    const a = accounts.find((x) => x.user_id === userId);
    if (launchMode === "home") {
      try {
        await api.openAccountBrowser(userId);
        toast(`Opened Homepage for ${a?.alias || a?.username || ""}`.trim());
      } catch (e) {
        toast(String(e), "err");
      }
      return;
    }

    const pid = parseInt(placeId, 10);
    if (!pid) {
      toast("Enter a Place ID first", "err");
      return;
    }
    try {
      await api.launchGame(userId, pid, jobId.trim());
      toast(`Launching ${a?.alias || a?.username || ""}`.trim());
      const name = game?.place_id === pid ? game.name : "";
      api.addRecent(pid, name).then(setRecents).catch(() => {});
    } catch (e) {
      toast(String(e), "err");
    }
  }

  async function launchChecked() {
    const ids = accounts
      .filter((a) => checked.has(a.user_id))
      .map((a) => a.user_id);

    if (launchMode === "home") {
      const targets = ids.length ? ids : selected != null ? [selected] : [];
      if (!targets.length) return;
      setBatchLaunching(true);
      try {
        let opened = 0;
        for (const uid of targets) {
          try {
            await api.openAccountBrowser(uid);
            opened++;
          } catch (e) {
            toast(String(e), "err");
          }
        }
        if (opened > 0) {
          toast(`Opened Homepage for ${opened} account(s)`);
        }
      } finally {
        setBatchLaunching(false);
      }
      return;
    }

    const pid = parseInt(placeId, 10);
    if (!pid) {
      toast("Enter a Place ID first", "err");
      return;
    }
    if (!ids.length) {
      if (selected != null) await launch(selected);
      return;
    }

    setBatchLaunching(true);
    const delayMs = (settings?.batch_launch_delay ?? 3) * 1000;
    let launched = 0;
    try {
      for (let i = 0; i < ids.length; i++) {
        const uid = ids[i];
        try {
          await api.launchGame(uid, pid, jobId.trim());
          launched++;
        } catch (e) {
          toast(String(e), "err");
        }
        if (i < ids.length - 1 && delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
      if (launched > 0) {
        const name = game?.place_id === pid ? game.name : "";
        api.addRecent(pid, name).then(setRecents).catch(() => {});
        toast(`Launched ${launched}/${ids.length} account(s)`);
      }
    } finally {
      setBatchLaunching(false);
    }
  }

  function toggleChecked(userId: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      next.has(userId) ? next.delete(userId) : next.add(userId);
      return next;
    });
  }

  function toggleCheckAll() {
    setChecked((prev) =>
      prev.size === accounts.length
        ? new Set()
        : new Set(accounts.map((a) => a.user_id))
    );
  }

  async function checkHealthAll() {
    if (checkingHealth || !accounts.length) return;
    setCheckingHealth(true);
    try {
      const list = await api.checkAccountsHealth();
      const map: Record<number, AccountHealth> = {};
      list.forEach((h) => (map[h.user_id] = h));
      setHealth(map);
      const issues = list.filter((h) => !h.valid || h.is_banned).length;
      toast(
        issues ? `${issues} account issue(s) found` : "All cookies healthy",
        issues ? "err" : "ok"
      );
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setCheckingHealth(false);
    }
  }

  async function openBrowser(a: AccountView) {
    try {
      await api.openAccountBrowser(a.user_id);
      toast(`Opened browser for ${a.alias || a.username}`);
    } catch (e) {
      toast(String(e), "err");
    }
  }

  async function reorder(fromId: number, targetId: number) {
    if (fromId === targetId) return;
    const ordered = [...accounts].sort((a, b) => a.order - b.order);
    const fromIdx = ordered.findIndex((a) => a.user_id === fromId);
    const toIdx = ordered.findIndex((a) => a.user_id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    const reindexed = ordered.map((a, i) => ({ ...a, order: i }));
    setAccounts(reindexed);
    try {
      await api.reorderAccounts(reindexed.map((a) => a.user_id));
    } catch (e) {
      toast(String(e), "err");
    }
  }

  async function saveLaunchToAccount() {
    if (selected == null) return;
    const pid = parseInt(placeId, 10) || null;
    try {
      const updated = await api.saveLaunch(selected, pid, jobId.trim());
      setAccounts((prev) =>
        prev.map((x) => (x.user_id === selected ? updated : x))
      );
      toast("Saved to account");
    } catch (e) {
      toast(String(e), "err");
    }
  }

  async function toggleAutoRelaunch(a: AccountView) {
    try {
      const updated = await api.setAutoRelaunch(a.user_id, !a.auto_relaunch);
      setAccounts((prev) =>
        prev.map((x) => (x.user_id === a.user_id ? updated : x))
      );
      toast(updated.auto_relaunch ? "Auto-relaunch on" : "Auto-relaunch off");
    } catch (e) {
      toast(String(e), "err");
    }
  }

  async function doRemove(a: AccountView) {
    try {
      await api.removeAccount(a.user_id);
      setAccounts((prev) => prev.filter((x) => x.user_id !== a.user_id));
      toast(`Removed ${a.username}`);
    } catch (e) {
      toast(String(e), "err");
    }
    setConfirmRemove(null);
  }

  async function rename(userId: number, alias: string) {
    try {
      const updated = await api.updateAccount(userId, { alias });
      setAccounts((prev) =>
        prev.map((x) => (x.user_id === userId ? updated : x))
      );
    } catch (e) {
      toast(String(e), "err");
    }
  }

  function pickPlace(pid: number, jid?: string) {
    setPlaceId(String(pid));
    if (jid !== undefined) setJobId(jid);
    setLaunchMode("game");
    setPage("accounts");
  }

  const selectedAccount =
    accounts.find((a) => a.user_id === selected) ?? null;
  const allGroups = [...new Set(accounts.map((a) => a.group))];

  return (
    <TooltipProvider>
      <div className="flex h-screen w-screen flex-col overflow-hidden border border-line bg-base text-main select-none">
        <TitleBar
          onOpenCommand={() => setCommandOpen(true)}
          activeClientsCount={activeClientsCount}
          onGoClients={() => setPage("clients")}
          onOpenSettings={() => setShowSettings(true)}
        />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <Sidebar
            active={page}
            onSelect={setPage}
            onOpenSettings={() => setShowSettings(true)}
            activeClientsCount={activeClientsCount}
          />

          <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-base">
            {page === "accounts" && (
              <AccountsPage
                accounts={accounts}
                loading={loading}
                presence={presence}
                avatars={avatars}
                health={health}
                checkingHealth={checkingHealth}
                settings={settings}
                selected={selected}
                checked={checked}
                batchLaunching={batchLaunching}
                launchMode={launchMode}
                placeId={placeId}
                jobId={jobId}
                game={game}
                gameLoading={gameLoading}
                gameError={gameError}
                recents={recents}
                onSelect={setSelected}
                onToggleCheck={toggleChecked}
                onToggleCheckAll={toggleCheckAll}
                onSetLaunchMode={setLaunchMode}
                onSetPlaceId={setPlaceId}
                onSetJobId={setJobId}
                onLaunch={launch}
                onLaunchChecked={launchChecked}
                onSaveLaunchToAccount={saveLaunchToAccount}
                onOpenAdd={() => setShowAdd(true)}
                onRefreshAll={refreshAll}
                onCheckHealthAll={checkHealthAll}
                onOpenBrowser={openBrowser}
                onRemove={setConfirmRemove}
                onRename={rename}
                onEditNotes={setEditingNotes}
                onMoveGroup={setMovingGroup}
                onUtilities={setUtilitiesFor}
                onToggleAutoRelaunch={toggleAutoRelaunch}
                onReorder={reorder}
              />
            )}

            {page === "clients" && (
              <ClientsPage onCountChange={setActiveClientsCount} />
            )}
            {page === "utilities" && (
              <UtilitiesModal
                embedded
                onClose={() => setPage("accounts")}
                selectedAccount={selectedAccount}
                accounts={accounts}
                onPick={pickPlace}
              />
            )}
            {page === "versions" && <VersionsExploitsPage />}
            {page === "control" && (
              <ControlPanelModal
                embedded
                onClose={() => setPage("accounts")}
              />
            )}
            {page === "logs" && (
              <LogsPage webhookUrl={settings?.discord_webhook_url} />
            )}
          </main>
        </div>

        <StatusBar
          selectedAccount={selectedAccount}
          checkedCount={checked.size}
          settings={settings}
          onOpenSettings={() => setShowSettings(true)}
        />

        <CommandPalette
          open={commandOpen}
          onOpenChange={setCommandOpen}
          accounts={accounts}
          recents={recents}
          onSelectPage={setPage}
          onSelectAccount={setSelected}
          onLaunchAccount={launch}
          onOpenBrowser={openBrowser}
          onPickRecent={(pid) => pickPlace(pid)}
          onOpenAdd={() => setShowAdd(true)}
          onOpenSettings={() => setShowSettings(true)}
          onCheckHealth={checkHealthAll}
          onRefreshAll={refreshAll}
          onOpenGamePicker={() =>
            api
              .openGamePicker(selected)
              .catch((e) => toast(String(e), "err"))
          }
          onArrangeClients={(action) =>
            api
              .arrangeClientWindows(action)
              .then((n) => toast(`Arranged ${n} window(s)`))
              .catch((e) => toast(String(e), "err"))
          }
        />

        {showAdd && (
          <AddAccountModal
            onClose={() => setShowAdd(false)}
            onAdded={(a) =>
              setAccounts((prev) => {
                const rest = prev.filter((x) => x.user_id !== a.user_id);
                setSelected(a.user_id);
                return [...rest, a];
              })
            }
          />
        )}

        {showSettings && (
          <SettingsModal
            onClose={() => setShowSettings(false)}
            onSaved={(s) => {
              setSettings(s);
              applyTheme(s);
            }}
          />
        )}

        {editingNotes && (
          <DescriptionModal
            account={editingNotes}
            onClose={() => setEditingNotes(null)}
            onSaved={(u) =>
              setAccounts((prev) =>
                prev.map((x) => (x.user_id === u.user_id ? u : x))
              )
            }
          />
        )}

        {utilitiesFor && (
          <AccountUtilitiesModal
            account={utilitiesFor}
            onClose={() => setUtilitiesFor(null)}
          />
        )}

        {movingGroup && (
          <MoveGroupModal
            account={movingGroup}
            groups={allGroups}
            onClose={() => setMovingGroup(null)}
            onMoved={(u) =>
              setAccounts((prev) =>
                prev.map((x) => (x.user_id === u.user_id ? u : x))
              )
            }
          />
        )}

        {confirmRemove && (
          <Dialog
            open
            onOpenChange={(o) => !o && setConfirmRemove(null)}
          >
            <DialogContent className="max-w-[360px]">
              <DialogHeader>
                <DialogTitle>Remove account</DialogTitle>
                <DialogDescription>
                  Remove{" "}
                  <span className="font-medium text-main">
                    {confirmRemove.alias || confirmRemove.username}
                  </span>{" "}
                  from the manager? This does not sign out the Roblox session.
                </DialogDescription>
              </DialogHeader>
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setConfirmRemove(null)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => doRemove(confirmRemove)}
                >
                  Remove
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        )}

        <Suspense fallback={null}>
          <UpdatePrompt />
        </Suspense>
        <Toaster />
      </div>
    </TooltipProvider>
  );
}
