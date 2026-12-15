import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  Clock,
  Cpu,
  EyeOff,
  Gauge,
  Globe,
  ImageOff,
  Info,
  Layers,
  Lock,
  Monitor,
  Palette,
  Radio,
  RefreshCw,
  Rocket,
  Search,
  Shuffle,
  XCircle,
} from "lucide-react";
import { api } from "../api";
import { useAppVersion } from "../lib/version";
import {
  isUpdateBusy,
  requestUpdateCheck,
  useUpdateStatus,
} from "../lib/updateStatus";
import { toast } from "../toast";
import { cn } from "../lib/utils";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Input } from "./ui/input";
import { Select } from "./ui/select";
import { Switch } from "./ui/switch";
import { Tooltip } from "./ui/tooltip";
import type { Settings } from "../types";

type Tab =
  | "appearance"
  | "display"
  | "launching"
  | "webhook"
  | "misc"
  | "security"
  | "about";

const CATEGORIES: {
  id: Tab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "appearance",
    label: "Appearance",
    subtitle: "Customize the neutral theme, contrast, and custom color tokens.",
    icon: Palette,
  },
  {
    id: "display",
    label: "Display",
    subtitle: "Control how accounts, avatars, and presence polling behave.",
    icon: Monitor,
  },
  {
    id: "launching",
    label: "Launching",
    subtitle: "Multi-instance behavior, server shuffling, and batch delays.",
    icon: Rocket,
  },
  {
    id: "webhook",
    label: "Webhooks",
    subtitle: "Send Discord notifications on launch or auto-relaunch recovery.",
    icon: Bell,
  },
  {
    id: "misc",
    label: "Engine & API",
    subtitle: "FPS unlocker FastFlags, developer mode, and local HTTP API.",
    icon: Cpu,
  },
  {
    id: "security",
    label: "Security",
    subtitle:
      "Encrypt your stored cookies and credentials with a master password.",
    icon: Lock,
  },
  {
    id: "about",
    label: "About",
    subtitle: "Application version, storage details, and update checks.",
    icon: Info,
  },
];

const THEME_PRESETS: Record<
  string,
  {
    base: string;
    panel: string;
    main: string;
    good: string;
    bad: string;
  }
> = {
  charcoal: {
    base: "#151516",
    panel: "#1a1a1b",
    main: "#ececef",
    good: "#4ade80",
    bad: "#ef4444",
  },
  obsidian: {
    base: "#0c0c0d",
    panel: "#141416",
    main: "#ececef",
    good: "#4ade80",
    bad: "#ef4444",
  },
  graphite: {
    base: "#1c1c1e",
    panel: "#242427",
    main: "#f2f2f5",
    good: "#4ade80",
    bad: "#ef4444",
  },
};

export default function SettingsModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (s: Settings) => void;
}) {
  const [tab, setTab] = useState<Tab>("display");
  const appVersion = useAppVersion();
  const updateStatus = useUpdateStatus();
  const [filter, setFilter] = useState("");
  const [s, setS] = useState<Settings | null>(null);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .getSettings()
      .then(setS)
      .catch(() => {});
  }, []);

  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    setS((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  function applyPreset(presetKey: string) {
    const p = THEME_PRESETS[presetKey];
    if (!p) return;
    setS((prev) =>
      prev
        ? {
            ...prev,
            theme_base: p.base,
            theme_panel: p.panel,
            theme_main: p.main,
            theme_good: p.good,
            theme_bad: p.bad,
          }
        : prev,
    );
  }

  const currentPreset = useMemo(() => {
    if (!s) return "charcoal";
    for (const [k, p] of Object.entries(THEME_PRESETS)) {
      if (
        s.theme_base.toLowerCase() === p.base &&
        s.theme_panel.toLowerCase() === p.panel
      ) {
        return k;
      }
    }
    return "custom";
  }, [s]);

  const activeCategory = CATEGORIES.find((c) => c.id === tab)!;

  async function save() {
    if (!s) return;
    setBusy(true);
    try {
      const saved = await api.saveSettings(s);
      if (pw) await api.setPassword(pw);
      onSaved(saved);
      toast("Settings saved");
      onClose();
    } catch (e) {
      toast(String(e), "err");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[580px] max-w-[780px] flex-col overflow-hidden p-0">
        <DialogHeader className="mb-0 flex-row items-center justify-between border-b border-line bg-base px-5 py-3 pr-12">
          <div className="flex items-center gap-2.5">
            <img
              src="/altis-mark.png"
              alt=""
              className="h-4 w-4 shrink-0 object-contain"
              draggable={false}
            />
            <DialogTitle>Settings</DialogTitle>
          </div>
          <div className="relative w-60">
            <Search className="pointer-events-none absolute left-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-dim" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search a setting"
              className="w-full border-b border-line-strong bg-transparent pb-1 pl-6 text-[13px] text-main outline-none placeholder:text-muted focus:border-white/35"
            />
          </div>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <aside className="flex w-[60px] shrink-0 flex-col items-center gap-2 border-r border-line bg-sidebar py-3">
            {CATEGORIES.filter(
              (c) =>
                !filter.trim() ||
                c.label.toLowerCase().includes(filter.toLowerCase()) ||
                c.subtitle.toLowerCase().includes(filter.toLowerCase()),
            ).map((c) => {
              const Icon = c.icon;
              const active = tab === c.id;
              return (
                <Tooltip key={c.id} label={c.label} side="right">
                  <button
                    type="button"
                    aria-label={c.label}
                    onClick={() => setTab(c.id)}
                    className={cn(
                      "flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border transition-colors",
                      active
                        ? "border-line-strong bg-active text-main"
                        : "border-transparent text-dim hover:bg-elevated hover:text-main",
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </button>
                </Tooltip>
              );
            })}
          </aside>

          <div className="min-h-0 flex-1 overflow-y-auto bg-base px-7 py-6">
            <div className="mb-6">
              <h2 className="text-[22px] font-semibold tracking-tight text-main leading-tight">
                {activeCategory.label}
              </h2>
              <p className="mt-1 text-[13px] text-dim">
                {activeCategory.subtitle}
              </p>
            </div>

            {!s ? (
              <div className="py-12 text-center text-sm text-dim">
                Loading settings...
              </div>
            ) : (
              <div className="space-y-6">
                {tab === "display" && (
                  <div className="space-y-1">
                    <SectionLabel>Account list</SectionLabel>
                    <ToggleRow
                      icon={EyeOff}
                      label="Hide usernames"
                      checked={s.hide_usernames}
                      onChange={(v) => set("hide_usernames", v)}
                    />
                    <ToggleRow
                      icon={ImageOff}
                      label="Disable avatar images"
                      checked={s.disable_images}
                      onChange={(v) => set("disable_images", v)}
                    />
                    <ToggleRow
                      icon={Radio}
                      label="Show presence status"
                      checked={s.show_presence}
                      onChange={(v) => set("show_presence", v)}
                    />
                    <SettingRow icon={Clock} label="Presence refresh rate">
                      <InlineOptions
                        value={String(s.presence_rate)}
                        onChange={(v) => set("presence_rate", +v)}
                        options={[
                          { value: "30", label: "30 s" },
                          { value: "60", label: "60 s" },
                          { value: "120", label: "120 s" },
                        ]}
                      />
                    </SettingRow>
                  </div>
                )}

                {tab === "launching" && (
                  <div className="space-y-1">
                    <SectionLabel>Roblox instances</SectionLabel>
                    <ToggleRow
                      icon={Layers}
                      label="Multi-instance Roblox"
                      checked={s.multi_roblox}
                      onChange={(v) => set("multi_roblox", v)}
                    />
                    <ToggleRow
                      icon={Shuffle}
                      label="Join random server when Job ID is empty"
                      checked={s.shuffle_job_id}
                      onChange={(v) => set("shuffle_job_id", v)}
                    />
                    <ToggleRow
                      icon={Globe}
                      label="Prefer lowest-population server"
                      checked={s.shuffle_lowest}
                      onChange={(v) => set("shuffle_lowest", v)}
                      disabled={!s.shuffle_job_id}
                    />
                    <ToggleRow
                      icon={XCircle}
                      label="Close previous instance on relaunch"
                      checked={s.close_previous}
                      onChange={(v) => set("close_previous", v)}
                    />
                    <ToggleRow
                      icon={Monitor}
                      label="Target Microsoft Store (UWP) client"
                      checked={s.use_uwp}
                      onChange={(v) => set("use_uwp", v)}
                    />
                    <SettingRow icon={Clock} label="Batch launch delay">
                      <InlineOptions
                        value={String(s.batch_launch_delay)}
                        onChange={(v) => set("batch_launch_delay", +v)}
                        options={[
                          { value: "0", label: "Off" },
                          { value: "3", label: "3 s" },
                          { value: "5", label: "5 s" },
                          { value: "10", label: "10 s" },
                        ]}
                      />
                    </SettingRow>
                  </div>
                )}

                {tab === "appearance" && (
                  <div className="space-y-6">
                    <div className="space-y-1">
                      <SectionLabel>Base theme</SectionLabel>
                      <SettingRow icon={Palette} label="Preset palette">
                        <div className="w-[180px]">
                          <Select
                            value={currentPreset}
                            onChange={applyPreset}
                            options={[
                              { value: "charcoal", label: "Neutral Charcoal" },
                              { value: "obsidian", label: "Obsidian Dark" },
                              { value: "graphite", label: "Graphite" },
                              ...(currentPreset === "custom"
                                ? [{ value: "custom", label: "Custom" }]
                                : []),
                            ]}
                          />
                        </div>
                      </SettingRow>
                    </div>

                    <div className="space-y-1">
                      <SectionLabel>Custom tokens</SectionLabel>
                      <div className="divide-y divide-line rounded-lg border border-line bg-panel">
                        <ColorRow
                          label="App background"
                          token="--bg-app"
                          value={s.theme_base}
                          onChange={(v) => set("theme_base", v)}
                        />
                        <ColorRow
                          label="Chrome & panels"
                          token="--bg-chrome"
                          value={s.theme_panel}
                          onChange={(v) => set("theme_panel", v)}
                        />
                        <ColorRow
                          label="Primary text"
                          token="--text-primary"
                          value={s.theme_main}
                          onChange={(v) => set("theme_main", v)}
                        />
                        <ColorRow
                          label="Status indicator"
                          token="--status-ok"
                          value={s.theme_good}
                          onChange={(v) => set("theme_good", v)}
                        />
                        <ColorRow
                          label="Error indicator"
                          token="--status-err"
                          value={s.theme_bad}
                          onChange={(v) => set("theme_bad", v)}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {tab === "webhook" && (
                  <div className="space-y-4">
                    <div>
                      <SectionLabel>Discord webhook</SectionLabel>
                      <div className="mt-2 flex gap-2">
                        <Input
                          value={s.discord_webhook_url}
                          onChange={(e) =>
                            set("discord_webhook_url", e.target.value)
                          }
                          placeholder="https://discord.com/api/webhooks/..."
                          className="font-mono"
                        />
                        <Button
                          variant="secondary"
                          onClick={() =>
                            api
                              .testWebhook(s.discord_webhook_url)
                              .then(() => toast("Webhook test sent"))
                              .catch((e) => toast(String(e), "err"))
                          }
                        >
                          Test
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <SectionLabel>Triggers</SectionLabel>
                      <ToggleRow
                        icon={RefreshCw}
                        label="Notify when auto-relauncher recovers a session"
                        checked={s.webhook_on_relaunch}
                        onChange={(v) => set("webhook_on_relaunch", v)}
                      />
                      <ToggleRow
                        icon={Rocket}
                        label="Notify on manual account launch"
                        checked={s.webhook_on_launch}
                        onChange={(v) => set("webhook_on_launch", v)}
                      />
                    </div>
                  </div>
                )}

                {tab === "misc" && (
                  <div className="space-y-1">
                    <SectionLabel>Performance & Local API</SectionLabel>
                    <ToggleRow
                      icon={Gauge}
                      label="FPS unlocker (ClientAppSettings)"
                      checked={s.fps_unlock}
                      onChange={(v) => set("fps_unlock", v)}
                    />
                    <SettingRow icon={Gauge} label="Target FPS">
                      <Input
                        type="number"
                        min={0}
                        value={s.fps_value}
                        onChange={(e) =>
                          set("fps_value", Math.max(0, +e.target.value))
                        }
                        className="w-24 text-right font-mono"
                      />
                    </SettingRow>
                    <ToggleRow
                      icon={Cpu}
                      label="Developer mode"
                      checked={s.developer_mode}
                      onChange={(v) => set("developer_mode", v)}
                    />
                    <ToggleRow
                      icon={Globe}
                      label="Enable local HTTP API"
                      checked={s.web_api_enabled}
                      onChange={(v) => set("web_api_enabled", v)}
                    />
                    <SettingRow icon={Globe} label="Web API port">
                      <Input
                        type="number"
                        value={s.web_api_port}
                        onChange={(e) =>
                          set("web_api_port", +e.target.value || 7963)
                        }
                        className="w-24 text-right font-mono"
                      />
                    </SettingRow>
                    {s.web_api_enabled && (
                      <p className="pt-2 text-xs text-dim">
                        Listening at{" "}
                        <code className="font-mono text-main">
                          http://127.0.0.1:{s.web_api_port}/accounts
                        </code>
                      </p>
                    )}
                  </div>
                )}

                {tab === "security" && (
                  <div className="space-y-3">
                    <SectionLabel>Master password</SectionLabel>
                    <Input
                      type="password"
                      value={pw}
                      onChange={(e) => setPw(e.target.value)}
                      placeholder="Leave blank to keep current password"
                    />
                    <p className="text-[13px] text-dim">
                      Your encrypted accounts file is re-encrypted with this
                      password on save and required at startup if set.
                    </p>
                  </div>
                )}

                {tab === "about" && (
                  <div className="flex items-center justify-between rounded-lg border border-line bg-panel p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-line-strong bg-elevated">
                        <img
                          src="/altis-mark.png"
                          alt="Altis"
                          className="h-6 w-6 object-contain"
                          draggable={false}
                        />
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-main">
                          Altis
                        </div>
                        <div className="mt-0.5 font-mono text-xs text-dim">
                          Version {appVersion}
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="secondary"
                      onClick={requestUpdateCheck}
                      disabled={isUpdateBusy(updateStatus)}
                    >
                      {updateStatus === "checking"
                        ? "Checking..."
                        : isUpdateBusy(updateStatus)
                          ? "Updating..."
                          : "Check for updates"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-line bg-panel px-5 py-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save} disabled={busy || !s}>
            {busy ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="pb-1 text-[13px] font-semibold text-main">{children}</h3>
  );
}

function SettingRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <Icon className="h-4 w-4 shrink-0 text-dim" />
        <span className="truncate text-[13.5px] text-main">{label}</span>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function ToggleRow({
  icon,
  label,
  checked,
  onChange,
  disabled,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <SettingRow icon={icon} label={label}>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
      />
    </SettingRow>
  );
}

function InlineOptions({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex items-center gap-3">
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              "cursor-pointer border-b-2 pb-0.5 text-[13px] font-medium transition-colors",
              active
                ? "border-main text-main"
                : "border-transparent text-dim hover:text-main",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function ColorRow({
  label,
  token,
  value,
  onChange,
}: {
  label: string;
  token: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div>
        <div className="text-[13.5px] font-medium text-main">{label}</div>
        <div className="font-mono text-xs text-muted">{token}</div>
      </div>
      <div className="flex items-center gap-2.5">
        <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-md border border-line-strong">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="absolute -inset-2 h-11 w-11 cursor-pointer border-0 bg-transparent p-0"
          />
        </label>
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-28 font-mono uppercase"
        />
      </div>
    </div>
  );
}
