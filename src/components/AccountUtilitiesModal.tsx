import { useState } from "react";
import { api } from "../api";
import { toast } from "../toast";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Input } from "./ui/input";
import { Select } from "./ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import type { AccountView } from "../types";

type Tab = "name" | "privacy" | "password" | "email" | "login";

const PRIVACY = ["All", "Followers", "Following", "Friends", "NoOne"];

export default function AccountUtilitiesModal({
  account,
  onClose,
}: {
  account: AccountView;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("name");
  const [busy, setBusy] = useState(false);

  const [displayName, setDisplayName] = useState(account.display_name);
  const [privacy, setPrivacy] = useState("All");
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [emailPw, setEmailPw] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast(ok);
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[460px] overflow-hidden p-0">
        <DialogHeader className="mb-0 border-b border-line bg-panel px-4 py-2.5">
          <DialogTitle>
            Utilities: {account.alias || account.username}
          </DialogTitle>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => setTab(v as Tab)}
          className="flex flex-col"
        >
          <TabsList className="bg-panel px-4">
            <TabsTrigger value="name">Display name</TabsTrigger>
            <TabsTrigger value="privacy">Privacy</TabsTrigger>
            <TabsTrigger value="password">Password</TabsTrigger>
            <TabsTrigger value="email">Email</TabsTrigger>
            <TabsTrigger value="login">Quick log in</TabsTrigger>
          </TabsList>

          <div className="p-4">
            <TabsContent value="name" className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-main">
                  New display name
                </label>
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => api.setDisplayName(account.user_id, displayName),
                      "Display name updated"
                    )
                  }
                >
                  Update
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="privacy" className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-main">
                  Who can follow me
                </label>
                <Select
                  value={privacy}
                  onChange={setPrivacy}
                  options={PRIVACY}
                />
              </div>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => api.setFollowPrivacy(account.user_id, privacy),
                      "Follow privacy updated"
                    )
                  }
                >
                  Apply
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="password" className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-main">
                  Current password
                </label>
                <Input
                  type="password"
                  value={curPw}
                  onChange={(e) => setCurPw(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-main">
                  New password
                </label>
                <Input
                  type="password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                />
              </div>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  disabled={busy || !curPw || !newPw}
                  onClick={() =>
                    run(
                      () => api.changePassword(account.user_id, curPw, newPw),
                      "Password changed"
                    )
                  }
                >
                  Change password
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="email" className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-main">
                  Account password
                </label>
                <Input
                  type="password"
                  value={emailPw}
                  onChange={(e) => setEmailPw(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-main">
                  New email
                </label>
                <Input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  disabled={busy || !emailPw || !email}
                  onClick={() =>
                    run(
                      () => api.changeEmail(account.user_id, emailPw, email),
                      "Email changed"
                    )
                  }
                >
                  Change email
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="login" className="space-y-3">
              <p className="text-xs leading-relaxed text-dim">
                Enter the 6-digit code shown on another device's Quick Log In
                screen to sign this account in there.
              </p>
              <Input
                className="text-center font-mono text-sm tracking-[0.3em]"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
              />
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  disabled={busy || code.length !== 6}
                  onClick={() =>
                    run(() => api.quickLogin(account.user_id, code), "Logged in")
                  }
                >
                  Confirm log in
                </Button>
              </div>
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
