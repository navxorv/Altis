import type { Settings } from "./types";

const LEGACY_DEFAULTS = {
  base: "#101010",
  panel: "#191919",
  main: "#f0f0f0",
  good: "#4ade80",
  bad: "#f87171",
};

export function applyTheme(s: Settings) {
  const root = document.documentElement.style;
  const setOrReset = (
    prop: string,
    val: string | undefined,
    legacyDefault: string
  ) => {
    if (!val || val.toLowerCase() === legacyDefault.toLowerCase()) {
      root.removeProperty(prop);
    } else {
      root.setProperty(prop, val);
    }
  };

  setOrReset("--color-base", s.theme_base, LEGACY_DEFAULTS.base);
  setOrReset("--color-panel", s.theme_panel, LEGACY_DEFAULTS.panel);
  setOrReset("--color-main", s.theme_main, LEGACY_DEFAULTS.main);
  setOrReset("--color-good", s.theme_good, LEGACY_DEFAULTS.good);
  setOrReset("--color-bad", s.theme_bad, LEGACY_DEFAULTS.bad);

  const isDefaultTheme =
    !s.theme_base ||
    s.theme_base.toLowerCase() === LEGACY_DEFAULTS.base ||
    s.theme_base.toLowerCase() === "#151516";

  if (!isDefaultTheme) {
    root.setProperty("--color-sidebar", shade(s.theme_base, 0.01));
    root.setProperty("--color-darker", shade(s.theme_base, -0.04));
    root.setProperty("--color-elevated", shade(s.theme_base, 0.05));
    root.setProperty("--color-active", shade(s.theme_base, 0.07));
  } else {
    root.removeProperty("--color-sidebar");
    root.removeProperty("--color-darker");
    root.removeProperty("--color-elevated");
    root.removeProperty("--color-active");
  }
}

function shade(hex: string, amount: number): string {
  const m = hex.replace("#", "");
  if (m.length !== 6) return hex;
  const num = parseInt(m, 16);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp((num >> 16) + 255 * amount);
  const g = clamp(((num >> 8) & 0xff) + 255 * amount);
  const b = clamp((num & 0xff) + 255 * amount);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
