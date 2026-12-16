import { cn } from "@/lib/utils";
import { CURRENCY_NAME } from "@/lib/game";

export function ShardIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cn("size-4 shrink-0", className)} aria-hidden="true">
      <path d="M9.5 1 3 8.2 6.6 15l6.4-5.4z" fill="currentColor" />
      <path d="M9.5 1 7.4 8.6 6.6 15 3 8.2z" fill="currentColor" opacity="0.55" />
      <path d="M9.5 1 7.4 8.6 13 9.6z" fill="var(--background)" opacity="0.25" />
    </svg>
  );
}

/** The player's Vessel Shards balance, as shown in the header. */
export function ShardBalance({ amount }: { amount: number }) {
  return (
    <span
      className="mr-1 flex items-center gap-1 rounded-full border border-primary/40 px-2.5 py-1 text-sm font-semibold text-primary tabular-nums"
      title={CURRENCY_NAME}
      aria-label={`${amount} ${CURRENCY_NAME}`}
    >
      <ShardIcon />
      <span aria-hidden="true">{amount}</span>
    </span>
  );
}
