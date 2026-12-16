import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { TradingCard } from "@/components/TradingCard";
import { ShardIcon } from "@/components/Shards";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { burnValue, canBurn, CURRENCY_NAME, formatShards } from "@/lib/game";
import { burnDuplicate } from "@/lib/packs.functions";
import {
  collectionQuery,
  meQuery,
  seasonQuery,
  todayExtraQuery,
  todayPackQuery,
} from "@/lib/queries";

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
  const queryClient = useQueryClient();
  const burn = useServerFn(burnDuplicate);
  const [burningId, setBurningId] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (cardId: string) => burn({ data: { cardId } }),
    onSuccess: (result) => {
      if (result.status === "burned") {
        toast.success(`Burned one copy. +${formatShards(result.gained)}.`);
      } else if (result.status === "last_copy") {
        toast("That's your last copy, so it can't be burned.");
      } else {
        toast("You don't own that card.");
      }
      for (const query of [collectionQuery, meQuery, todayPackQuery, todayExtraQuery]) {
        queryClient.invalidateQueries({ queryKey: query.queryKey });
      }
    },
    onError: () => toast.error("The card wouldn't burn. Please try again."),
    onSettled: () => setBurningId(null),
  });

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
  const burning = cards.find((card) => card.id === burningId);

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
          return (
            <div key={card.id} className="min-w-0">
              <TradingCard card={card} veiled={count === 0} count={count} />
              {canBurn(count) && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-2 h-auto w-full gap-1 px-2 py-1.5 text-xs whitespace-normal"
                  disabled={mutation.isPending}
                  aria-label={`Burn a copy of ${card.name} for ${formatShards(burnValue(card.rarity))}`}
                  onClick={() => setBurningId(card.id)}
                >
                  Burn
                  <ShardIcon className="size-3.5 text-primary" />+{formatShards(burnValue(card.rarity))}
                </Button>
              )}
            </div>
          );
        })}
      </div>
      <AlertDialog
        open={burning !== undefined}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) setBurningId(null);
        }}
      >
        {burning && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Burn a copy of {burning.name}?</AlertDialogTitle>
              <AlertDialogDescription>
                One of your {counts[burning.id] ?? 0} copies is destroyed for good and you get +
                {formatShards(burnValue(burning.rarity))} ({CURRENCY_NAME}). You keep{" "}
                {(counts[burning.id] ?? 1) - 1}.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={mutation.isPending}>Keep it</AlertDialogCancel>
              <AlertDialogAction
                disabled={mutation.isPending}
                onClick={(event) => {
                  event.preventDefault();
                  mutation.mutate(burning.id);
                }}
              >
                {mutation.isPending ? "Burning…" : "Burn it"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}
