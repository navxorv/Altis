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
import type { AccountView } from "../types";

export default function MoveGroupModal({
  account,
  groups,
  onClose,
  onMoved,
}: {
  account: AccountView;
  groups: string[];
  onClose: () => void;
  onMoved: (a: AccountView) => void;
}) {
  const [group, setGroup] = useState(account.group);

  async function save() {
    try {
      const updated = await api.updateAccount(account.user_id, {
        group: group.trim() || "Default",
      });
      onMoved(updated);
      toast(`Moved to ${updated.group}`);
      onClose();
    } catch (e) {
      toast(String(e), "err");
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[340px]">
        <DialogHeader>
          <DialogTitle>Move to group</DialogTitle>
        </DialogHeader>
        <Input
          autoFocus
          list="group-list"
          value={group}
          onChange={(e) => setGroup(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          placeholder="Group name"
        />
        <datalist id="group-list">
          {groups.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <p className="mt-2 text-[11px] leading-relaxed text-dim">
          Tip: prefix with a number to sort groups (e.g. "1 Main", "07 Alts").
          The number is hidden in the list.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save}>
            Move
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
