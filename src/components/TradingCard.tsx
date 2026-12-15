import type { CSSProperties } from "react";

import { cn } from "@/lib/utils";
import type { Rarity } from "@/lib/game";
import { CardArt } from "./CardArt";

export type CardView = {
  number: number;
  name: string;
  artist_name: string;
  rarity: Rarity;
  art_url: string | null;
};

export function rarityStyle(rarity: Rarity): CSSProperties {
  return { "--rc": `var(--rarity-${rarity})` } as CSSProperties;
}

export function TradingCard({
  card,
  locked = false,
  veiled = false,
  count,
  className,
}: {
  card: CardView;
  /** Not collected yet: shown dimmed with its name hidden. */
  locked?: boolean;
  /** Art blurred out as a teaser, with the name and rarity still readable. */
  veiled?: boolean;
  count?: number;
  className?: string;
}) {
  const shiny = !locked && !veiled && (card.rarity === "epic" || card.rarity === "legendary");
  return (
    <div
      style={rarityStyle(card.rarity)}
      className={cn(
        "@container relative aspect-[5/7] w-full",
        locked && "opacity-45 grayscale",
        className,
      )}
    >
      <div className="flex h-full flex-col rounded-[6cqw] bg-paper p-[5cqw] text-paper-foreground shadow-card">
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-[2.5cqw] border-[1cqw] border-(--rc)">
          <div
            data-veiled={veiled ? "true" : undefined}
            className={cn("h-full w-full", veiled && "scale-125 blur-[7cqw] saturate-75")}
          >
            {card.art_url ? (
              <img
                src={card.art_url}
                alt=""
                loading="lazy"
                draggable={!veiled}
                className="h-full w-full object-cover"
              />
            ) : (
              <CardArt seed={card.number} rarity={card.rarity} />
            )}
          </div>
          {shiny && <div className="foil" />}
        </div>
        <div className="pt-[4cqw]">
          <p className="truncate font-display text-[7.5cqw] leading-tight font-semibold">
            {locked ? "Not found yet" : card.name}
          </p>
          <div className="mt-[1.5cqw] grid grid-cols-[minmax(0,1fr)_auto] items-center gap-[2cqw] text-[5.2cqw]">
            <span className="truncate opacity-70">
              No. {String(card.number).padStart(2, "0")} · {card.artist_name}
            </span>
            <span className="shrink-0 rounded-full bg-(--rc) px-[2.5cqw] py-[0.6cqw] font-semibold capitalize">
              {card.rarity}
            </span>
          </div>
        </div>
      </div>
      {count !== undefined && count > 1 && (
        <span className="absolute -top-2 -right-2 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground shadow-card">
          ×{count}
        </span>
      )}
    </div>
  );
}

export function CardBack({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex h-full w-full items-center justify-center rounded-xl border border-primary/40 bg-card shadow-card",
        className,
      )}
    >
      <div className="flex h-[88%] w-[84%] items-center justify-center rounded-lg border border-primary/30 bg-[image:var(--gradient-night)]">
        <span className="font-display text-4xl text-primary italic">ta</span>
      </div>
    </div>
  );
}
