import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { utcDay, type Rarity } from "./game";

export type SeasonCard = {
  id: string;
  number: number;
  name: string;
  artist_name: string;
  rarity: Rarity;
  art_url: string | null;
};

export type SeasonData = {
  season: {
    id: string;
    slug: string;
    name: string;
    tagline: string;
    starts_on: string;
    ends_on: string;
  };
  /** True while today falls inside the season's dates. */
  active: boolean;
  cards: SeasonCard[];
};

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

/** The season running today, or the most recent one when none is running. */
export async function fetchCurrentSeason(): Promise<SeasonData | null> {
  const supabase = publicClient();
  const { data: seasons, error } = await supabase
    .from("seasons")
    .select("id, slug, name, tagline, starts_on, ends_on")
    .order("starts_on", { ascending: false })
    .limit(50);
  if (error) throw new Error("Could not load seasons");

  const today = utcDay(new Date());
  const running = seasons.find((s) => s.starts_on <= today && today <= s.ends_on);
  const season = running ?? seasons.find((s) => s.starts_on <= today) ?? seasons[0];
  if (!season) return null;

  const { data: cards, error: cardsError } = await supabase
    .from("cards")
    .select("id, number, name, artist_name, rarity, art_url")
    .eq("season_id", season.id)
    .order("number");
  if (cardsError) throw new Error("Could not load cards");

  return { season, active: running !== undefined, cards };
}
