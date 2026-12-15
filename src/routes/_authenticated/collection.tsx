import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { TradingCard } from "@/components/TradingCard";
import { Button } from "@/components/ui/button";
import { collectionQuery, seasonQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/collection")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(seasonQuery),
      context.queryClient.ensureQueryData(collectionQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Your collection — Tiny Atelier" },
      { name: "description", content: "Every card you've collected this season." },
      { property: "og:title", content: "Your collection — Tiny Atelier" },
      { property: "og:description", content: "Every card you've collected this season." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CollectionPage,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

function CollectionPage() {
  const { data: seasonData } = useSuspenseQuery(seasonQuery);
  const { data: counts } = useSuspenseQuery(collectionQuery);

  if (!seasonData) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-3xl">No season yet</h1>
      </div>
    );
  }

  const { season, cards } = seasonData;
  const found = cards.filter((card) => (counts[card.id] ?? 0) > 0).length;
  const copies = cards.reduce((sum, card) => sum + (counts[card.id] ?? 0), 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:flex sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-medium tracking-wide text-primary uppercase">{season.name}</p>
          <h1 className="mt-1 font-display text-4xl">Your collection</h1>
          <p className="mt-2 text-muted-foreground">
            {found} of {cards.length} found · {copies} {copies === 1 ? "card" : "cards"} in total
          </p>
        </div>
        <Button asChild className="justify-self-start">
          <Link to="/pack">Today's pack</Link>
        </Button>
      </div>
      <div
        className="mt-4 h-2 overflow-hidden rounded-full bg-secondary"
        role="progressbar"
        aria-label="Season progress"
        aria-valuemin={0}
        aria-valuemax={cards.length}
        aria-valuenow={found}
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${cards.length ? (found / cards.length) * 100 : 0}%` }}
        />
      </div>
      <div className="mt-10 grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {cards.map((card) => {
          const count = counts[card.id] ?? 0;
          return <TradingCard key={card.id} card={card} veiled={count === 0} count={count} />;
        })}
      </div>
    </div>
  );
}
