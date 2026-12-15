import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { RouteError, RouteNotFound } from "@/components/RouteStates";
import { TradingCard, rarityStyle } from "@/components/TradingCard";
import { Button } from "@/components/ui/button";
import { RARITIES, RARITY_WEIGHTS, formatDay } from "@/lib/game";
import { collectionQuery, meQuery, seasonQuery } from "@/lib/queries";

const TITLE = "Tiny Atelier — collect tiny art, one pack a day";
const DESCRIPTION =
  "A card collecting game inspired by Artist Trading Cards. Open a free pack of 1-3 cards every day and fill the season's collection.";

export const Route = createFileRoute("/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(seasonQuery),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

/** The card shown in the middle of the three example cards, when the season has it. */
const FEATURED_CARD = "Skull Hollow Hermit";

const STEPS = [
  { title: "Open a pack every day", text: "One free pack a day, with 1 to 3 cards inside. Your very first pack always has 3." },
  { title: "Chase the rarities", text: "Five tiers, from everyday commons to the rarest legendaries." },
  { title: "Fill the season", text: "Each season runs three months with its own set of art." },
];

function Index() {
  const { data } = useSuspenseQuery(seasonQuery);
  const { data: me } = useQuery(meQuery);
  const { data: counts } = useQuery({ ...collectionQuery, enabled: Boolean(me) });

  const cta = me ? (
    <Button asChild size="lg">
      <Link to="/pack">Open today's pack</Link>
    </Button>
  ) : (
    <Button asChild size="lg">
      <Link to="/auth">Start collecting</Link>
    </Button>
  );

  if (!data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="font-display text-4xl">Tiny art, one pack a day.</h1>
        <p className="mt-4 text-muted-foreground">The first season is on its way.</p>
      </div>
    );
  }

  const { season, cards } = data;
  const pick = (rarity: string) => cards.find((c) => c.rarity === rarity);
  const centre = cards.find((c) => c.name === FEATURED_CARD) ?? pick("legendary");
  const fan = [pick("epic"), centre, pick("rare")].filter((c) => c !== undefined);
  const tilt = ["-rotate-8 translate-y-4", "z-10 -translate-y-2", "rotate-8 translate-y-4"];

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24">
      <section className="grid items-center gap-12 py-14 md:grid-cols-2 md:py-20">
        <div className="min-w-0">
          <p className="text-sm font-medium tracking-wide text-primary uppercase">
            {season.name} · {formatDay(season.starts_on)} – {formatDay(season.ends_on)}
          </p>
          <h1 className="mt-4 font-display text-5xl leading-[1.05] font-semibold text-balance sm:text-6xl">
            Tiny art, <em className="text-primary">one pack</em> a day.
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            A collecting game inspired by Artist Trading Cards. No stats, no battles — just small
            pieces of art to find, keep and admire.
          </p>
          <div className="mt-8">{cta}</div>
        </div>
        <div className="flex min-w-0 justify-center px-6">
          {fan.map((card, i) => (
            <div key={card.id} className={`-mx-4 w-32 shrink-0 sm:w-48 ${tilt[i] ?? ""}`}>
              <TradingCard card={card} />
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {STEPS.map((step, i) => (
          <div key={step.title} className="rounded-xl border border-border bg-card/60 p-6">
            <span className="font-display text-3xl text-primary italic">{i + 1}</span>
            <h2 className="mt-2 font-display text-xl">{step.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
          </div>
        ))}
      </section>

      <section className="mt-20">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:flex sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="font-display text-3xl">{season.name}</h2>
            <p className="mt-1 text-muted-foreground">
              {season.tagline} {cards.length} cards to find
              {me && counts ? `, ${cards.filter((c) => (counts[c.id] ?? 0) > 0).length} found so far.` : "."}{" "}
              Each one stays hidden until you pull it.
            </p>
          </div>
          <ul className="flex flex-wrap gap-2 text-xs" aria-label="Chance of each rarity per card">
            {RARITIES.map((rarity) => (
              <li
                key={rarity}
                style={rarityStyle(rarity)}
                className="rounded-full border border-(--rc) px-2.5 py-1 text-(--rc) capitalize"
              >
                {rarity} {RARITY_WEIGHTS[rarity]}%
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {cards.map((card) => (
            <TradingCard
              key={card.id}
              card={card}
              veiled={!me || (counts?.[card.id] ?? 0) === 0}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
