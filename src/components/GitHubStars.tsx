import { useEffect, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Star } from "lucide-react";

const REPO = { user: "navxorv", repo: "Altis" };

export default function GitHubStars() {
  const [stars, setStars] = useState<number | null>(null);

  useEffect(() => {
    fetch(`https://api.github.com/repos/${REPO.user}/${REPO.repo}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setStars(d.stargazers_count ?? null))
      .catch(() => {});
  }, []);

  return (
    <button
      type="button"
      onClick={() =>
        openUrl(`https://github.com/${REPO.user}/${REPO.repo}`).catch(() => {})
      }
      className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-dim transition-colors hover:bg-elevated hover:text-main"
    >
      <Star className="h-3 w-3 text-dim" />
      <span>GitHub</span>
      {stars !== null && (
        <span className="font-mono text-[10.5px] tabular-nums text-main">
          {stars.toLocaleString()}
        </span>
      )}
    </button>
  );
}
