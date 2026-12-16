import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import { EXTRA_PACK_COST, burnValue, rollPack, utcDay } from "./game";
import type { SeasonCard } from "./season.server";

export type PulledCard = SeasonCard & { isNew: boolean };

export type OpenPackResult =
  | { status: "opened"; cards: PulledCard[] }
  | { status: "already_opened" }
  | { status: "no_season" };

export type ExtraPackResult =
  | { status: "opened"; cards: PulledCard[]; shards: number }
  | { status: "not_enough" }
  | { status: "already_bought" }
  | { status: "daily_first" }
  | { status: "no_season" };

export type BurnResult =
  | { status: "burned"; gained: number; copies: number; shards: number }
  | { status: "last_copy" }
  | { status: "not_owned" };

/** Reads the small result object the database steps return. */
function readResult(value: Json): { status: string; shards: number; copies: number } {
  const row = value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
  const num = (v: Json | undefined) => (typeof v === "number" ? v : 0);
  return {
    status: typeof row["status"] === "string" ? row["status"] : "",
    shards: num(row["shards"]),
    copies: num(row["copies"]),
  };
}

/** The season running today and its cards, or null between seasons. */
async function loadRunningSeason(today: string) {
  const { data: season, error: seasonError } = await supabaseAdmin
    .from("seasons")
    .select("id")
    .lte("starts_on", today)
    .gte("ends_on", today)
    .order("starts_on", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (seasonError) throw new Error("Could not load the season");
  if (!season) return null;

  const { data: cards, error: cardsError } = await supabaseAdmin
    .from("cards")
    .select("id, number, name, artist_name, rarity, art_url")
    .eq("season_id", season.id);
  if (cardsError) throw new Error("Could not load the cards");
  if (cards.length === 0) return null;
  return { seasonId: season.id, cards };
}

/** Which of these cards the player already owns, read before the new copies are added. */
async function ownedAmong(userId: string, cardIds: string[]): Promise<Set<string>> {
  const { data: owned } = await supabaseAdmin
    .from("user_cards")
    .select("card_id")
    .eq("user_id", userId)
    .in("card_id", cardIds);
  return new Set((owned ?? []).map((row) => row.card_id));
}

/**
 * Opens today's pack for a player the caller has already authenticated.
 * The unique (user_id, opened_on) row is claimed first, so two requests can never both win.
 */
export async function openPackFor(userId: string): Promise<OpenPackResult> {
  const today = utcDay(new Date());
  const running = await loadRunningSeason(today);
  if (!running) return { status: "no_season" };
  const { seasonId, cards } = running;

  const { data: opening, error: openingError } = await supabaseAdmin
    .from("pack_openings")
    .insert({ user_id: userId, season_id: seasonId, opened_on: today })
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

  const ownedIds = await ownedAmong(
    userId,
    pulled.map((c) => c.id),
  );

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

/**
 * Buys today's extra pack with shards for a player the caller has already authenticated.
 * The database step takes the shards (only when there are enough), claims the day's one
 * extra purchase and adds the cards together, so a failure leaves nothing half-done.
 * The daily (user_id, opened_on) claim in pack_openings is never touched.
 */
export async function buyExtraPackFor(userId: string): Promise<ExtraPackResult> {
  const today = utcDay(new Date());
  const running = await loadRunningSeason(today);
  if (!running) return { status: "no_season" };

  const { data: daily, error: dailyError } = await supabaseAdmin
    .from("pack_openings")
    .select("id")
    .eq("user_id", userId)
    .eq("opened_on", today)
    .maybeSingle();
  if (dailyError) throw new Error("Could not check today's pack");
  if (!daily) return { status: "daily_first" };

  // Same rules as a daily pack; the first-pack rule never applies to an extra pack.
  const pulled = rollPack(running.cards, Math.random, false);
  const ownedIds = await ownedAmong(
    userId,
    pulled.map((c) => c.id),
  );

  const { data, error } = await supabaseAdmin.rpc("buy_extra_pack", {
    p_user_id: userId,
    p_season_id: running.seasonId,
    p_day: today,
    p_cost: EXTRA_PACK_COST,
    p_card_ids: pulled.map((c) => c.id),
  });
  if (error) {
    console.error("extra pack failed", error.code);
    throw new Error("Could not open the extra pack");
  }
  const result = readResult(data);
  if (result.status === "not_enough") return { status: "not_enough" };
  if (result.status === "already_bought") return { status: "already_bought" };
  if (result.status !== "opened") throw new Error("Could not open the extra pack");

  return {
    status: "opened",
    shards: result.shards,
    cards: pulled.map((card) => ({ ...card, isNew: !ownedIds.has(card.id) })),
  };
}

/**
 * Burns one duplicate copy of a card for shards. The database step checks the player owns
 * more than one copy, removes one and pays the shards together.
 */
export async function burnDuplicateFor(userId: string, cardId: string): Promise<BurnResult> {
  const { data: card, error: cardError } = await supabaseAdmin
    .from("cards")
    .select("rarity")
    .eq("id", cardId)
    .maybeSingle();
  if (cardError) throw new Error("Could not load the card");
  if (!card) return { status: "not_owned" };

  const gained = burnValue(card.rarity);
  const { data, error } = await supabaseAdmin.rpc("burn_duplicate", {
    p_user_id: userId,
    p_card_id: cardId,
    p_shards: gained,
  });
  if (error) {
    console.error("burn failed", error.code);
    throw new Error("Could not burn the card");
  }
  const result = readResult(data);
  if (result.status === "last_copy") return { status: "last_copy" };
  if (result.status === "not_owned") return { status: "not_owned" };
  if (result.status !== "burned") throw new Error("Could not burn the card");
  return { status: "burned", gained, copies: result.copies, shards: result.shards };
}
