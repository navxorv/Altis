import { useEffect, useState } from "react";
import { Check, Search, Send, UserPlus } from "lucide-react";
import { api } from "../api";
import { toast } from "../toast";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import type { AccountView, FriendRequestItem, UserLookup } from "../types";

export default function FriendsTab({
  accounts,
  selectedAccount,
}: {
  accounts: AccountView[];
  selectedAccount: AccountView | null;
}) {
  const [username, setUsername] = useState("");
  const [target, setTarget] = useState<UserLookup | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [requests, setRequests] = useState<FriendRequestItem[]>([]);
  const [loadingReq, setLoadingReq] = useState(false);

  useEffect(() => {
    setPicked(new Set(accounts.map((a) => a.user_id)));
  }, [accounts]);

  async function findUser() {
    if (!username.trim()) return;
    setBusy(true);
    try {
      const u = await api.lookupUser(username);
      setTarget(u);
    } catch (e) {
      setTarget(null);
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  function toggle(uid: number) {
    setPicked((prev) => {
      const next = new Set(prev);
      next.has(uid) ? next.delete(uid) : next.add(uid);
      return next;
    });
  }

  async function sendMass() {
    if (!target) return;
    const ids = [...picked];
    if (!ids.length) {
      toast("Select at least one account", "err");
      return;
    }
    setBusy(true);
    try {
      const res = await api.massAddFriend(ids, target.name);
      toast(
        `Sent ${res.sent}${res.failed.length ? `, ${res.failed.length} failed` : ""}`,
        res.sent ? "ok" : "err"
      );
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  async function loadRequests() {
    if (!selectedAccount) return;
    setLoadingReq(true);
    try {
      const list = await api.listFriendRequests(selectedAccount.user_id);
      setRequests(list);
      if (!list.length) toast("No pending friend requests");
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setLoadingReq(false);
    }
  }

  async function accept(requesterId: number) {
    if (!selectedAccount) return;
    try {
      await api.acceptFriendRequest(selectedAccount.user_id, requesterId);
      setRequests((prev) => prev.filter((r) => r.id !== requesterId));
      toast("Friend request accepted");
    } catch (e) {
      toast(String(e), "err");
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="space-y-3 rounded-lg border border-line bg-panel p-4">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-main">
          <UserPlus className="h-3.5 w-3.5 text-dim" />
          Mass Add Friend
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <Input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && findUser()}
              placeholder="Target Roblox username..."
              className="pl-8"
            />
          </div>
          <Button variant="default" onClick={findUser} disabled={busy}>
            Search
          </Button>
        </div>

        {target && (
          <div className="space-y-2.5 border-t border-line pt-3">
            <div className="flex items-center justify-between text-xs">
              <span>
                Target:{" "}
                <strong className="font-semibold text-main">
                  {target.displayName}
                </strong>{" "}
                <span className="font-mono text-[11px] text-dim">
                  @{target.name}
                </span>
              </span>
              <div className="flex gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setPicked(new Set(accounts.map((a) => a.user_id)))
                  }
                  className="cursor-pointer text-dim hover:text-main"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setPicked(new Set())}
                  className="cursor-pointer text-dim hover:text-main"
                >
                  None
                </button>
              </div>
            </div>

            <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto rounded-md border border-line bg-base p-2">
              {accounts.map((a) => (
                <div
                  key={a.user_id}
                  onClick={() => toggle(a.user_id)}
                  className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-elevated"
                >
                  <div onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={picked.has(a.user_id)}
                      onCheckedChange={() => toggle(a.user_id)}
                    />
                  </div>
                  <span className="truncate text-main">
                    {a.alias || a.username}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <Button variant="primary" onClick={sendMass} disabled={busy}>
                <Send className="h-3 w-3" />
                {busy
                  ? "Sending..."
                  : `Send from ${picked.size} account(s)`}
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-lg border border-line bg-panel p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[13px] font-semibold text-main">
              Incoming Friend Requests
            </div>
            <div className="text-[11px] text-dim">
              {selectedAccount
                ? `Account: ${selectedAccount.alias || selectedAccount.username}`
                : "Select an account in Accounts first"}
            </div>
          </div>
          <Button
            variant="default"
            size="sm"
            onClick={loadRequests}
            disabled={!selectedAccount || loadingReq}
          >
            {loadingReq ? "Loading..." : "Load"}
          </Button>
        </div>

        {requests.length > 0 && (
          <div className="space-y-1.5">
            {requests.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-md border border-line bg-base px-3 py-2 text-xs"
              >
                <div className="min-w-0 truncate">
                  <span className="font-medium text-main">
                    {r.displayName}
                  </span>{" "}
                  <span className="font-mono text-[11px] text-dim">
                    @{r.name}
                  </span>
                </div>
                <Button
                  variant="secondary"
                  size="xs"
                  onClick={() => accept(r.id)}
                >
                  <Check className="h-3 w-3" />
                  Accept
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
