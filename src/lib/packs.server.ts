import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { rollPack, utcDay } from "./game";
import type { SeasonCard } from "./season.server";

export type PulledCard = SeasonCard & { isNew: boolean };

export type OpenPackResult =
  | { status: "opened"; cards: PulledCard[] }
  | { status: "already_opened" }
  | { status: "no_season" };

/**
 * Opens today's pack for a player the caller has already authenticated.
 * The unique (user_id, opened_on) row is claimed first, so two requests can never both win.
 */
export async function openPackFor(userId: string): Promise<OpenPackResult> {
  const today = utcDay(new Date());

  const { data: season, error: seasonError } = await supabaseAdmin
    .from("seasons")
    .select("id")
    .lte("starts_on", today)
    .gte("ends_on", today)
    .order("starts_on", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (seasonError) throw new Error("Could not load the season");
  if (!season) return { status: "no_season" };

  const { data: cards, error: cardsError } = await supabaseAdmin
    .from("cards")
    .select("id, number, name, artist_name, rarity, art_url")
    .eq("season_id", season.id);
  if (cardsError) throw new Error("Could not load the cards");
  if (cards.length === 0) return { status: "no_season" };

  const { data: opening, error: openingError } = await supabaseAdmin
    .from("pack_openings")
    .insert({ user_id: userId, season_id: season.id, opened_on: today })
    .select("id")
    .single();
  if (openingError) {
    if (openingError.code === "23505") return { status: "already_opened" };
    console.error("pack opening failed", openingError.code);
    throw new Error("Could not open the pack");
  }

  // The row just claimed is the only one this player has when this is their first pack ever.
  const { count: openings, error: countError } = await supabaseAdmin
    .from("pack_openings")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (countError) console.error("pack count failed", countError.code);
  const pulled = rollPack(cards, Math.random, openings === 1);

  const { data: owned } = await supabaseAdmin
    .from("user_cards")
    .select("card_id")
    .eq("user_id", userId)
    .in(
      "card_id",
      pulled.map((c) => c.id),
    );
  const ownedIds = new Set((owned ?? []).map((row) => row.card_id));

  const { error: insertError } = await supabaseAdmin
    .from("user_cards")
    .insert(
      pulled.map((card) => ({ user_id: userId, card_id: card.id, pack_opening_id: opening.id })),
    );
  if (insertError) {
    // Give the player their pack back rather than leaving an empty opening.
    await supabaseAdmin.from("pack_openings").delete().eq("id", opening.id);
    console.error("pack cards failed", insertError.code);
    throw new Error("Could not open the pack");
  }

  return {
    status: "opened",
    cards: pulled.map((card) => ({ ...card, isNew: !ownedIds.has(card.id) })),
  };
}
