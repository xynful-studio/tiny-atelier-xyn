// Pure game rules: pack size, rarity odds and the daily reset. No I/O here so the rules stay testable.

export const RARITIES = ["common", "uncommon", "rare", "epic", "legendary"] as const;
export type Rarity = (typeof RARITIES)[number];

/** Chance (out of 100) that a single card slot rolls each rarity. */
export const RARITY_WEIGHTS: Record<Rarity, number> = {
  common: 55,
  uncommon: 27,
  rare: 12,
  epic: 5,
  legendary: 1,
};

/** A daily pack holds 1-3 cards. */
export const PACK_SIZE_WEIGHTS = [
  { size: 1, weight: 50 },
  { size: 2, weight: 35 },
  { size: 3, weight: 15 },
] as const;

export const MIN_PACK_SIZE = 1;
export const MAX_PACK_SIZE = 3;

/** A collector's very first pack is always full, to start the collection. */
export const FIRST_PACK_SIZE = MAX_PACK_SIZE;

export type Rng = () => number;

function pickWeighted<T>(options: readonly { value: T; weight: number }[], rng: Rng): T {
  const total = options.reduce((sum, o) => sum + o.weight, 0);
  let roll = rng() * total;
  for (const option of options) {
    roll -= option.weight;
    if (roll < 0) return option.value;
  }
  const last = options[options.length - 1];
  if (!last) throw new Error("pickWeighted needs at least one option");
  return last.value;
}

export function rollPackSize(rng: Rng): number {
  return pickWeighted(
    PACK_SIZE_WEIGHTS.map((o) => ({ value: o.size as number, weight: o.weight })),
    rng,
  );
}

export function rollRarity(rng: Rng): Rarity {
  return pickWeighted(
    RARITIES.map((r) => ({ value: r, weight: RARITY_WEIGHTS[r] })),
    rng,
  );
}

/** How many cards a pack holds: the first pack a collector ever opens is full, later ones roll 1-3. */
export function packSizeFor(isFirstPack: boolean, rng: Rng): number {
  return isFirstPack ? FIRST_PACK_SIZE : rollPackSize(rng);
}

/** Rolls one pack from a season's cards: 1-3 different cards, each slot rolling its own rarity. */
export function rollPack<C extends { id: string; rarity: Rarity }>(
  cards: readonly C[],
  rng: Rng = Math.random,
  isFirstPack = false,
): C[] {
  const size = Math.min(packSizeFor(isFirstPack, rng), cards.length);
  const picked: C[] = [];
  for (let slot = 0; slot < size; slot++) {
    const rolled = RARITIES.indexOf(rollRarity(rng));
    // If the rolled tier has nothing left, fall back to the nearest lower tier, then higher.
    const order = [...RARITIES.slice(0, rolled + 1).reverse(), ...RARITIES.slice(rolled + 1)];
    for (const rarity of order) {
      const pool = cards.filter((c) => c.rarity === rarity && !picked.includes(c));
      const card = pool[Math.floor(rng() * pool.length)];
      if (card) {
        picked.push(card);
        break;
      }
    }
  }
  return picked;
}

/** The currency earned by burning duplicates. */
export const CURRENCY_NAME = "Vessel Shards";

/** Shards paid out for burning one duplicate copy of a card of each rarity. */
export const BURN_VALUES: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 5,
  epic: 10,
  legendary: 25,
};

/** What one extra pack costs, in shards. At most one extra pack a day. */
export const EXTRA_PACK_COST = 10;

export function burnValue(rarity: Rarity): number {
  return BURN_VALUES[rarity];
}

/** A player can never burn their last copy of a card. */
export function canBurn(copies: number): boolean {
  return copies > 1;
}

export function canAfford(balance: number, cost: number): boolean {
  return balance >= cost;
}

export function canBuyExtraPack(balance: number): boolean {
  return canAfford(balance, EXTRA_PACK_COST);
}

export function formatShards(amount: number): string {
  return `${amount} ${amount === 1 ? "shard" : "shards"}`;
}

/** The pack day: one pack per player per UTC calendar day. */
export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** When the next daily pack unlocks (the next UTC midnight). */
export function nextPackAt(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Formats a YYYY-MM-DD day the same way on server and browser. */
export function formatDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return `${MONTHS[(m ?? 1) - 1] ?? ""} ${d ?? ""}, ${y ?? ""}`;
}
