import { useEffect, useState } from "react";
import { Copy, Play, Search, Star, Trash2, UserPlus } from "lucide-react";
import { api } from "../api";
import { toast } from "../toast";
import FriendsTab from "./FriendsTab";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Input } from "./ui/input";
import { Switch } from "./ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import type {
  AccountView,
  Favorite,
  GameCard,
  Outfit,
  PlaceCard,
  ServerInfo,
  Settings,
} from "../types";

type Tab =
  | "servers"
  | "games"
  | "favorites"
  | "universe"
  | "outfits"
  | "follow"
  | "friends"
  | "watcher";

const TABS: { id: Tab; label: string }[] = [
  { id: "servers", label: "Servers" },
  { id: "games", label: "Games" },
  { id: "favorites", label: "Favorites" },
  { id: "universe", label: "Universe" },
  { id: "outfits", label: "Outfits" },
  { id: "follow", label: "Follow" },
  { id: "friends", label: "Friends" },
  { id: "watcher", label: "Watcher" },
];

export default function UtilitiesModal({
  onClose,
  selectedAccount,
  accounts = [],
  onPick,
  embedded = false,
}: {
  onClose: () => void;
  selectedAccount: AccountView | null;
  accounts?: AccountView[];
  onPick: (placeId: number, jobId?: string) => void;
  embedded?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("servers");

  const content = (
    <Tabs
      value={tab}
      onValueChange={(v) => setTab(v as Tab)}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <div className="flex shrink-0 flex-wrap items-end justify-between gap-4 border-b border-line bg-base px-6 pb-3 pt-5">
        {embedded && (
          <div>
            <h1 className="text-[22px] font-semibold tracking-tight text-main leading-tight">
              Utilities & Friends
            </h1>
            <p className="mt-0.5 text-[13px] text-dim">
              Server browser, game discovery, outfits, friend manager, and watcher.
            </p>
          </div>
        )}
        <TabsList className="border-b-0 overflow-x-auto">
          {TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id}>
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        <TabsContent value="servers">
          <ServersTab onPick={onPick} />
        </TabsContent>
        <TabsContent value="games">
          <GamesTab onPick={onPick} />
        </TabsContent>
        <TabsContent value="favorites">
          <FavoritesTab onPick={onPick} />
        </TabsContent>
        <TabsContent value="universe">
          <UniverseTab onPick={onPick} />
        </TabsContent>
        <TabsContent value="outfits">
          <OutfitsTab account={selectedAccount} />
        </TabsContent>
        <TabsContent value="follow">
          <FollowTab account={selectedAccount} />
        </TabsContent>
        <TabsContent value="friends">
          <FriendsTab accounts={accounts} selectedAccount={selectedAccount} />
        </TabsContent>
        <TabsContent value="watcher">
          <WatcherTab />
        </TabsContent>
      </div>
    </Tabs>
  );

  if (embedded) return content;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[560px] max-w-[760px] flex-col p-0">
        <DialogHeader className="mb-0 border-b border-line px-5 py-3">
          <DialogTitle>Utilities & Friends</DialogTitle>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}

function ServersTab({ onPick }: { onPick: (p: number, j?: string) => void }) {
  const [placeId, setPlaceId] = useState("");
  const [servers, setServers] = useState<ServerInfo[]>([]);
  const [busy, setBusy] = useState(false);

  async function load() {
    const id = parseInt(placeId, 10);
    if (!id) return;
    setBusy(true);
    try {
      const page = await api.listServers(id, "");
      setServers(page.servers);
      if (!page.servers.length) toast("No public servers found");
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2.5">
        <Input
          value={placeId}
          onChange={(e) => setPlaceId(e.target.value.replace(/\D/g, ""))}
          onKeyDown={(e) => e.key === "Enter" && load()}
          placeholder="Enter Place ID..."
          className="max-w-xs font-mono"
        />
        <Button variant="primary" onClick={load} disabled={busy}>
          {busy ? "Loading..." : "List servers"}
        </Button>
      </div>

      {servers.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-line">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Job ID</TableHead>
                <TableHead className="w-[110px]">Players</TableHead>
                <TableHead className="w-[90px] text-right">Ping</TableHead>
                <TableHead className="w-[80px] text-right">FPS</TableHead>
                <TableHead className="w-[90px] text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {servers.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="selectable max-w-[260px] truncate font-mono text-xs text-dim">
                    {s.id}
                  </TableCell>
                  <TableCell className="font-mono tabular-nums text-main">
                    {s.playing}/{s.maxPlayers}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-dim">
                    {s.ping ? `${s.ping}ms` : "—"}
                  </TableCell>
                  <TableCell className="text-right font-mono tabular-nums text-dim">
                    {s.fps ? `${Math.round(s.fps)}` : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => {
                        onPick(parseInt(placeId, 10), s.id);
                        toast("Server set. Launch to join");
                      }}
                    >
                      <Play className="h-3 w-3" />
                      Join
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function GamesTab({ onPick }: { onPick: (p: number, j?: string) => void }) {
  const [kw, setKw] = useState("");
  const [games, setGames] = useState<GameCard[]>([]);
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState(false);

  async function load() {
    if (!kw.trim()) return;
    setBusy(true);
    setSearched(true);
    try {
      setGames(await api.browseGames(kw));
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2.5">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={kw}
            onChange={(e) => setKw(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search games by name..."
            className="pl-9"
          />
        </div>
        <Button variant="primary" onClick={load} disabled={busy}>
          {busy ? "Searching..." : "Search"}
        </Button>
      </div>

      {searched && !busy && games.length === 0 && (
        <div className="py-12 text-center text-sm text-dim">No games found.</div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {games.map((g) => (
          <div
            key={g.place_id}
            className="flex items-center gap-3 rounded-lg border border-line bg-panel p-3"
          >
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md border border-line bg-elevated">
              {g.image_url && (
                <img
                  src={g.image_url}
                  className="h-full w-full object-cover"
                  alt=""
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13.5px] font-medium text-main">
                {g.name}
              </div>
              <div className="font-mono text-xs tabular-nums text-dim">
                {g.player_count.toLocaleString()} playing
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Button
                variant="secondary"
                size="xs"
                onClick={() => onPick(g.place_id)}
              >
                Use
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Favorite"
                onClick={() =>
                  api
                    .addFavorite(g.place_id, g.name, "")
                    .then(() => toast("Favorited"))
                    .catch((e) => toast(String(e), "err"))
                }
              >
                <Star className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FavoritesTab({ onPick }: { onPick: (p: number, j?: string) => void }) {
  const [favs, setFavs] = useState<Favorite[]>([]);
  useEffect(() => {
    api.getFavorites().then(setFavs).catch(() => {});
  }, []);

  if (!favs.length) {
    return (
      <div className="py-14 text-center text-sm text-dim">
        No favorites yet. Star games from the Games tab.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Experience</TableHead>
            <TableHead className="w-[140px]">Place ID</TableHead>
            <TableHead className="w-[120px] text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {favs.map((f) => (
            <TableRow key={f.place_id}>
              <TableCell className="font-medium text-main">
                {f.name || `Place ${f.place_id}`}
              </TableCell>
              <TableCell className="font-mono text-xs text-dim">
                {f.place_id}
              </TableCell>
              <TableCell className="text-right">
                <div className="inline-flex items-center gap-1">
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => onPick(f.place_id, f.job_id)}
                  >
                    Use
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove favorite"
                    className="text-[#e07a7a] hover:bg-bad/10 hover:text-bad"
                    onClick={() =>
                      api.removeFavorite(f.place_id).then(setFavs).catch(() => {})
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function UniverseTab({ onPick }: { onPick: (p: number, j?: string) => void }) {
  const [placeId, setPlaceId] = useState("");
  const [universe, setUniverse] = useState<number | null>(null);
  const [places, setPlaces] = useState<PlaceCard[]>([]);

  async function grab() {
    const id = parseInt(placeId, 10);
    if (!id) return;
    try {
      const u = await api.getUniverseId(id);
      setUniverse(u);
      setPlaces(await api.getUniversePlaces(u));
    } catch (e) {
      toast(String(e), "err");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2.5">
        <Input
          value={placeId}
          onChange={(e) => setPlaceId(e.target.value.replace(/\D/g, ""))}
          onKeyDown={(e) => e.key === "Enter" && grab()}
          placeholder="Place ID..."
          className="max-w-xs font-mono"
        />
        <Button variant="primary" onClick={grab}>
          Get universe
        </Button>
      </div>

      {universe != null && (
        <div className="flex items-center gap-2 rounded-lg border border-line bg-panel px-4 py-2.5 text-[13px]">
          <span className="text-dim">Universe ID:</span>
          <span className="selectable font-mono font-medium text-main">
            {universe}
          </span>
          <Button
            variant="outline"
            size="xs"
            className="ml-auto"
            onClick={() => {
              navigator.clipboard.writeText(String(universe));
              toast("Universe ID copied");
            }}
          >
            <Copy className="h-3 w-3" />
            Copy
          </Button>
        </div>
      )}

      {places.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-line">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Place Name</TableHead>
                <TableHead className="w-[140px]">Place ID</TableHead>
                <TableHead className="w-[80px] text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {places.map((p) => (
                <TableRow key={p.place_id}>
                  <TableCell className="font-medium text-main">
                    {p.name}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-dim">
                    {p.place_id}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="secondary"
                      size="xs"
                      onClick={() => onPick(p.place_id)}
                    >
                      Use
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function OutfitsTab({ account }: { account: AccountView | null }) {
  const [username, setUsername] = useState(account?.username ?? "");
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!username.trim()) return;
    setBusy(true);
    try {
      setOutfits(await api.listOutfits(username.trim()));
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2.5">
        <Input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load()}
          placeholder="Roblox username to browse..."
          className="max-w-xs"
        />
        <Button variant="primary" onClick={load} disabled={busy}>
          {busy ? "Loading..." : "Load outfits"}
        </Button>
      </div>

      {!account && (
        <p className="text-[13px] text-[#e07a7a]">
          Select an account in Accounts to wear outfits.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {outfits.map((o) => (
          <div
            key={o.id}
            className="flex flex-col overflow-hidden rounded-lg border border-line bg-panel"
          >
            <div className="aspect-square bg-darker">
              {o.image_url && (
                <img
                  src={o.image_url}
                  className="h-full w-full object-cover"
                  alt=""
                />
              )}
            </div>
            <div className="flex items-center justify-between gap-2 p-2.5">
              <span className="truncate text-[13px] text-main">{o.name}</span>
              <Button
                variant="secondary"
                size="xs"
                disabled={!account}
                onClick={() =>
                  account &&
                  api
                    .wearOutfit(account.user_id, o.id)
                    .then(() => toast(`${account.username} wore ${o.name}`))
                    .catch((e) => toast(String(e), "err"))
                }
              >
                Wear
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FollowTab({ account }: { account: AccountView | null }) {
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);

  async function follow() {
    if (!account) {
      toast("Select an account first", "err");
      return;
    }
    if (!username.trim()) return;
    setBusy(true);
    try {
      await api.followUser(account.user_id, username.trim());
      toast(`${account.username} following ${username.trim()}`);
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md space-y-3 rounded-lg border border-line bg-panel p-5">
      <div>
        <h3 className="text-sm font-semibold text-main">Follow into game</h3>
        <p className="mt-1 text-[13px] text-dim">
          Join the server a target player is currently in using{" "}
          <span className="font-medium text-main">
            {account ? account.alias || account.username : "no account selected"}
          </span>
          .
        </p>
      </div>
      <div className="flex gap-2">
        <Input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && follow()}
          placeholder="Username to follow..."
        />
        <Button variant="primary" onClick={follow} disabled={busy || !account}>
          <UserPlus className="h-4 w-4" />
          {busy ? "Joining..." : "Follow"}
        </Button>
      </div>
    </div>
  );
}

function WatcherTab() {
  const [s, setS] = useState<Settings | null>(null);
  useEffect(() => {
    api.getSettings().then(setS).catch(() => {});
  }, []);

  function upd<K extends keyof Settings>(k: K, v: Settings[K]) {
    setS((p) => (p ? { ...p, [k]: v } : p));
  }
  async function save() {
    if (!s) return;
    try {
      await api.saveSettings(s);
      toast("Watcher settings saved");
    } catch (e) {
      toast(String(e), "err");
    }
  }

  if (!s) {
    return (
      <div className="py-12 text-center text-sm text-dim">Loading...</div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="divide-y divide-line rounded-lg border border-line bg-panel">
        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <div className="text-[13.5px] font-medium text-main">
              Enable Roblox watcher
            </div>
            <div className="text-xs text-dim">
              Monitor active Roblox clients & auto-relaunch crashed instances
            </div>
          </div>
          <Switch
            checked={s.watcher_enabled}
            onCheckedChange={(v) => upd("watcher_enabled", v)}
          />
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <div className="text-[13.5px] font-medium text-main">
              Scan interval
            </div>
            <div className="text-xs text-dim">
              Frequency of process checks
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={1}
              value={s.watcher_scan_interval}
              onChange={(e) =>
                upd("watcher_scan_interval", Math.max(1, +e.target.value))
              }
              className="w-20 text-right font-mono"
            />
            <span className="text-[13px] text-dim">sec</span>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <div className="text-[13.5px] font-medium text-main">
              Close Roblox if memory is low
            </div>
            <div className="text-xs text-dim">
              Automatically kill stuck/idle clients below RAM threshold
            </div>
          </div>
          <Switch
            checked={s.watcher_close_memory}
            onCheckedChange={(v) => upd("watcher_close_memory", v)}
          />
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <div>
            <div className="text-[13.5px] font-medium text-main">
              Memory threshold
            </div>
            <div className="text-xs text-dim">Minimum working set RAM</div>
          </div>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={1}
              value={s.watcher_memory_mb}
              onChange={(e) =>
                upd("watcher_memory_mb", Math.max(1, +e.target.value))
              }
              className="w-24 text-right font-mono"
            />
            <span className="text-[13px] text-dim">MB</span>
          </div>
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <div className="text-[13.5px] font-medium text-main">
            Save window positions
          </div>
          <Switch
            checked={s.watcher_save_positions}
            onCheckedChange={(v) => upd("watcher_save_positions", v)}
          />
        </div>

        <div className="flex items-center justify-between px-4 py-3">
          <div className="text-[13.5px] font-medium text-main">
            Ignore existing processes on startup
          </div>
          <Switch
            checked={s.watcher_ignore_existing}
            onCheckedChange={(v) => upd("watcher_ignore_existing", v)}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button variant="primary" onClick={save}>
          Save watcher settings
        </Button>
      </div>
    </div>
  );
}
