import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { ShardIcon } from "@/components/Shards";
import { CardBack, TradingCard } from "@/components/TradingCard";
import { Button } from "@/components/ui/button";
import { canBuyExtraPack, EXTRA_PACK_COST, nextPackAt } from "@/lib/game";
import { openDailyPack, openExtraPack } from "@/lib/packs.functions";
import type { PulledCard } from "@/lib/packs.server";
import {
  collectionQuery,
  meQuery,
  seasonQuery,
  todayExtraQuery,
  todayPackQuery,
} from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/pack")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(seasonQuery),
      context.queryClient.ensureQueryData(todayPackQuery),
      context.queryClient.ensureQueryData(todayExtraQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Today's pack — Tiny Atelier" },
      { name: "description", content: "Open your free daily pack of 1 to 3 cards." },
      { property: "og:title", content: "Today's pack — Tiny Atelier" },
      { property: "og:description", content: "Open your free daily pack of 1 to 3 cards." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PackPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function Countdown({ onDone }: { onDone: () => void }) {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const target = nextPackAt(new Date()).getTime();
    const tick = () => {
      const ms = target - Date.now();
      setLeft(Math.max(0, ms));
      if (ms <= 0) {
        clearInterval(timer);
        onDone();
      }
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [onDone]);

  if (left === null) return <span>soon</span>;
  const total = Math.floor(left / 1000);
  const part = (value: number) => String(value).padStart(2, "0");
  return (
    <span className="tabular-nums">
      {part(Math.floor(total / 3600))}:{part(Math.floor((total % 3600) / 60))}:{part(total % 60)}
    </span>
  );
}

/** Freshly pulled cards arrive face down and are flipped one by one. */
function Reveal({
  cards,
  doneTitle,
  packLabel,
  children,
}: {
  cards: PulledCard[];
  doneTitle: string;
  packLabel: string;
  /** Shown once every card is face up. */
  children: ReactNode;
}) {
  const [revealed, setRevealed] = useState<number[]>([]);
  const allRevealed = revealed.length === cards.length;
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 text-center">
      <h1 className="font-display text-4xl">{allRevealed ? doneTitle : "Tap to reveal"}</h1>
      <p className="mt-2 text-muted-foreground">
        {cards.length === 1 ? "1 card" : `${cards.length} cards`} in {packLabel}.
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-6">
        {cards.map((card, i) => {
          const shown = revealed.includes(i);
          return (
            <div key={card.id} className="w-56 max-w-[70vw]">
              <button
                type="button"
                className="flip block aspect-[5/7] w-full rounded-xl text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                data-flipped={shown}
                aria-label={shown ? `${card.name}, ${card.rarity}` : `Reveal card ${i + 1}`}
                onClick={() => setRevealed((prev) => (prev.includes(i) ? prev : [...prev, i]))}
              >
                <div className="flip-inner">
                  <div className="flip-face">
                    <CardBack />
                  </div>
                  <div className="flip-face flip-front" aria-hidden={!shown}>
                    <TradingCard card={card} />
                  </div>
                </div>
              </button>
              <p className="mt-3 h-5 text-sm font-semibold text-primary">
                {shown && card.isNew ? "New!" : shown ? "Duplicate" : ""}
              </p>
            </div>
          );
        })}
      </div>
      {!allRevealed && (
        <Button
          variant="secondary"
          className="mt-8"
          onClick={() => setRevealed(cards.map((_, i) => i))}
        >
          Reveal all
        </Button>
      )}
      {allRevealed && children}
    </div>
  );
}

function PackPage() {
  const queryClient = useQueryClient();
  const { data: seasonData } = useSuspenseQuery(seasonQuery);
  const { data: today } = useSuspenseQuery(todayPackQuery);
  const { data: todayExtra } = useSuspenseQuery(todayExtraQuery);
  const { data: me } = useQuery(meQuery);
  const openPack = useServerFn(openDailyPack);
  const openExtra = useServerFn(openExtraPack);

  const refreshAll = () => {
    for (const query of [todayPackQuery, todayExtraQuery, collectionQuery, meQuery]) {
      queryClient.invalidateQueries({ queryKey: query.queryKey });
    }
  };

  const mutation = useMutation({
    mutationFn: () => openPack(),
    onSuccess: (result) => {
      if (result.status === "already_opened") toast("You've already opened today's pack.");
      if (result.status === "no_season") toast("There's no season running right now.");
      refreshAll();
    },
    onError: () => toast.error("The pack wouldn't open. Please try again."),
  });

  const extra = useMutation({
    mutationFn: () => openExtra(),
    onSuccess: (result) => {
      if (result.status === "not_enough") toast("You don't have enough shards for an extra pack.");
      if (result.status === "already_bought") toast("You've already opened today's extra pack.");
      if (result.status === "daily_first") toast("Open today's free pack first.");
      if (result.status === "no_season") toast("There's no season running right now.");
      refreshAll();
    },
    onError: () => toast.error("The extra pack wouldn't open. Please try again."),
  });

  const refreshToday = () => {
    mutation.reset();
    extra.reset();
    refreshAll();
  };

  if (!seasonData || !seasonData.active) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-3xl">Between seasons</h1>
        <p className="mt-2 text-muted-foreground">
          There's no season running right now. Packs return when the next one begins.
        </p>
        <Button asChild variant="secondary" className="mt-6">
          <Link to="/collection">See your collection</Link>
        </Button>
      </div>
    );
  }

  const fresh = mutation.data?.status === "opened" ? mutation.data.cards : null;
  const freshExtra = extra.data?.status === "opened" ? extra.data.cards : null;

  // One extra pack a day, offered after the daily pack to players who can afford it.
  const canOfferExtra =
    !todayExtra && !freshExtra && me != null && canBuyExtraPack(me.shards) && !extra.isPending;
  const afterPack = (
    <>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button asChild variant={canOfferExtra || extra.isPending ? "secondary" : "default"}>
          <Link to="/collection">See your collection</Link>
        </Button>
        {(canOfferExtra || extra.isPending) && (
          <Button disabled={extra.isPending} onClick={() => extra.mutate()}>
            <ShardIcon />
            {extra.isPending ? "Opening…" : `Open an extra pack (${EXTRA_PACK_COST} shards)`}
          </Button>
        )}
      </div>
      <p className="mt-6 text-sm text-muted-foreground">
        Next pack in <Countdown onDone={refreshToday} />
      </p>
    </>
  );

  if (freshExtra) {
    return (
      <Reveal key="extra" cards={freshExtra} doneTitle="Your extra pull" packLabel="your extra pack">
        {afterPack}
      </Reveal>
    );
  }

  if (fresh) {
    return (
      <Reveal key="daily" cards={fresh} doneTitle="Today's pull" packLabel="today's pack">
        {afterPack}
      </Reveal>
    );
  }

  // Already opened earlier today.
  if (today) {
    const byId = new Map(seasonData.cards.map((card) => [card.id, card]));
    const find = (ids: string[]) => ids.map((id) => byId.get(id)).filter((c) => c !== undefined);
    const cards = find(today.cardIds);
    const extraCards = todayExtra ? find(todayExtra.cardIds) : [];
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <h1 className="font-display text-4xl">Today's pull</h1>
        <div className="mt-10 flex flex-wrap justify-center gap-6">
          {cards.map((card, i) => (
            <div key={`${card.id}-${i}`} className="w-56 max-w-[70vw]">
              <TradingCard card={card} />
            </div>
          ))}
        </div>
        {extraCards.length > 0 && (
          <>
            <h2 className="mt-12 font-display text-2xl">Extra pack</h2>
            <div className="mt-6 flex flex-wrap justify-center gap-6">
              {extraCards.map((card, i) => (
                <div key={`${card.id}-${i}`} className="w-56 max-w-[70vw]">
                  <TradingCard card={card} />
                </div>
              ))}
            </div>
          </>
        )}
        {afterPack}
      </div>
    );
  }

  // Sealed pack waiting.
  return (
    <div className="mx-auto max-w-md px-4 py-12 text-center">
      <h1 className="font-display text-4xl">Your daily pack is ready</h1>
      <p className="mt-2 text-muted-foreground">{seasonData.season.name} · 1 to 3 cards inside</p>
      <div className="mx-auto mt-10 flex aspect-[5/7] w-56 -rotate-3 flex-col items-center justify-between rounded-xl bg-[image:var(--gradient-foil)] p-5 text-primary-foreground shadow-card">
        <span className="w-full border-b border-dashed border-primary-foreground/40 pb-2 text-xs font-semibold tracking-[0.3em] uppercase">
          Daily pack
        </span>
        <span className="font-display text-4xl leading-none font-semibold italic">
          {seasonData.season.name}
        </span>
        <span className="w-full border-t border-dashed border-primary-foreground/40 pt-2 text-xs font-semibold tracking-[0.3em] uppercase">
          Tiny Atelier
        </span>
      </div>
      <Button
        size="lg"
        className="mt-10"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate()}
      >
        {mutation.isPending ? "Opening…" : "Open today's pack"}
      </Button>
    </div>
  );
}
