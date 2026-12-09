import { Gamepad2 } from "lucide-react";
import type { GameInfo } from "../types";

function compact(n: number): string {
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1) + "B";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

export default function GamePanel({
  loading,
  error,
  info,
}: {
  loading: boolean;
  error: string | null;
  info: GameInfo | null;
}) {
  if (!loading && !error && !info) return null;

  return (
    <div className="flex h-10 items-center justify-between gap-4 border-b border-line bg-base px-6 text-[13px]">
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded border border-line bg-panel">
          {info?.image_url ? (
            <img
              src={info.image_url}
              alt=""
              className="h-full w-full object-cover"
              draggable={false}
            />
          ) : (
            <Gamepad2 className="h-3.5 w-3.5 text-dim" />
          )}
        </div>

        {error ? (
          <span className="truncate text-[#e07a7a]">{error}</span>
        ) : loading && !info ? (
          <span className="text-dim">Resolving Place info...</span>
        ) : info ? (
          <div className="flex min-w-0 items-baseline gap-2 truncate">
            <span className="truncate font-medium text-main">
              {info.name || "Untitled experience"}
            </span>
            <span className="truncate text-xs text-muted">
              by {info.creator || "Unknown"}
            </span>
          </div>
        ) : null}
      </div>

      {info && !error && (
        <div className="flex shrink-0 items-center gap-4 text-xs text-dim">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-good/85" />
            <span className="font-mono tabular-nums text-main">
              {compact(info.playing)}
            </span>
            <span>playing</span>
          </span>
          <span className="hidden sm:inline">
            <span className="font-mono tabular-nums text-main">
              {compact(info.visits)}
            </span>{" "}
            visits
          </span>
          <span>
            max{" "}
            <span className="font-mono tabular-nums text-main">
              {info.max_players}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
