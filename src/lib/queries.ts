import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { utcDay } from "./game";
import { getCurrentSeason } from "./season.functions";

export const seasonQuery = queryOptions({
  queryKey: ["season"],
  queryFn: () => getCurrentSeason(),
  staleTime: 5 * 60_000,
});

/** The signed-in player and their profile, or null when signed out. Browser only. */
export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return null;
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, avatar, shards")
      .eq("id", user.id)
      .maybeSingle();
    return {
      id: user.id,
      email: user.email ?? "",
      displayName: profile?.display_name ?? "Collector",
      avatar: profile?.avatar ?? "a1",
      shards: profile?.shards ?? 0,
    };
  },
  staleTime: 60_000,
});

/** Card ids pulled from today's pack, or null when today's pack is still sealed. */
export const todayPackQuery = queryOptions({
  queryKey: ["today-pack"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("pack_openings")
      .select("id, user_cards(card_id)")
      .eq("opened_on", utcDay(new Date()))
      .maybeSingle();
    if (error) throw new Error("Could not check today's pack");
    if (!data) return null;
    return { cardIds: data.user_cards.map((row) => row.card_id) };
  },
});

/** Card ids pulled from today's extra pack, or null when none was bought today. */
export const todayExtraQuery = queryOptions({
  queryKey: ["today-extra"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("extra_purchases")
      .select("id, user_cards(card_id)")
      .eq("opened_on", utcDay(new Date()))
      .maybeSingle();
    if (error) throw new Error("Could not check today's extra pack");
    if (!data) return null;
    return { cardIds: data.user_cards.map((row) => row.card_id) };
  },
});

/** How many copies of each card the player owns, keyed by card id. */
export const collectionQuery = queryOptions({
  queryKey: ["collection"],
  queryFn: async () => {
    const counts: Record<string, number> = {};
    const page = 1000;
    for (let from = 0; ; from += page) {
      const { data, error } = await supabase
        .from("user_cards")
        .select("card_id")
        .order("id")
        .range(from, from + page - 1);
      if (error) throw new Error("Could not load your collection");
      for (const row of data) counts[row.card_id] = (counts[row.card_id] ?? 0) + 1;
      if (data.length < page) break;
    }
    return counts;
  },
});
