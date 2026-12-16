import { describe, expect, it } from "vitest";

import {
  BURN_VALUES,
  EXTRA_PACK_COST,
  RARITIES,
  burnValue,
  canAfford,
  canBurn,
  canBuyExtraPack,
  nextPackAt,
  rollPack, rollPackSize, utcDay, type Rarity } from "@/lib/game";

const season = RARITIES.flatMap((rarity, t) =>
  Array.from({ length: 4 }, (_, i) => ({ id: `${rarity}-${i}`, rarity: rarity as Rarity, t })),
);

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}

describe("daily pack", () => {
  it("always holds 1 to 3 cards from the season, with no repeats", () => {
    const sizes = new Set<number>();
    for (let seed = 1; seed <= 2000; seed++) {
      const pack = rollPack(season, seeded(seed));
      sizes.add(pack.length);
      expect(pack.length).toBeGreaterThanOrEqual(1);
      expect(pack.length).toBeLessThanOrEqual(3);
      expect(new Set(pack.map((c) => c.id)).size).toBe(pack.length);
      for (const card of pack) expect(season).toContain(card);
    }
    expect([...sizes].sort()).toEqual([1, 2, 3]);
  });

  it("never rolls a size outside 1-3 at the edges of the dice", () => {
    expect(rollPackSize(() => 0)).toBe(1);
    expect(rollPackSize(() => 0.999999)).toBe(3);
  });

  it("still fills the pack when a rarity tier has no cards", () => {
    const commonsOnly = season.filter((c) => c.rarity === "common");
    const pack = rollPack(commonsOnly, () => 0.999999);
    expect(pack).toHaveLength(3);
  });

  it("gives a collector's first pack 3 cards every time, with no repeats", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const pack = rollPack(season, seeded(seed), true);
      expect(pack).toHaveLength(3);
      expect(new Set(pack.map((c) => c.id)).size).toBe(3);
    }
    expect(rollPack(season, () => 0, true)).toHaveLength(3);
    expect(rollPack(season, () => 0, false)).toHaveLength(1);
  });

  it("is one pack per UTC day, unlocking again at the next UTC midnight", () => {
    const morning = new Date("2026-12-13T00:00:01Z");
    const night = new Date("2026-12-13T23:59:59Z");
    expect(utcDay(morning)).toBe("2026-12-13");
    expect(utcDay(night)).toBe(utcDay(morning));
    expect(nextPackAt(night).toISOString()).toBe("2026-12-14T00:00:00.000Z");
    expect(utcDay(nextPackAt(night))).not.toBe(utcDay(night));
  });
});

describe("vessel shards", () => {
  it("pays 1, 2, 5, 10 and 25 shards for burning a common up to a legendary", () => {
    expect(burnValue("common")).toBe(1);
    expect(burnValue("uncommon")).toBe(2);
    expect(burnValue("rare")).toBe(5);
    expect(burnValue("epic")).toBe(10);
    expect(burnValue("legendary")).toBe(25);
    expect(Object.keys(BURN_VALUES).sort()).toEqual([...RARITIES].sort());
  });

  it("never lets a player burn their last copy of a card", () => {
    expect(canBurn(0)).toBe(false);
    expect(canBurn(1)).toBe(false);
    expect(canBurn(2)).toBe(true);
    expect(canBurn(7)).toBe(true);
  });

  it("sells an extra pack for 10 shards, only to players who can afford it", () => {
    expect(EXTRA_PACK_COST).toBe(10);
    expect(canBuyExtraPack(0)).toBe(false);
    expect(canBuyExtraPack(9)).toBe(false);
    expect(canBuyExtraPack(10)).toBe(true);
    expect(canBuyExtraPack(11)).toBe(true);
    expect(canAfford(4, 5)).toBe(false);
    expect(canAfford(5, 5)).toBe(true);
  });

  it("rolls an extra pack like a daily pack: 1 to 3 cards, never the first-pack rule", () => {
    const sizes = new Set<number>();
    for (let seed = 1; seed <= 2000; seed++) sizes.add(rollPack(season, seeded(seed), false).length);
    expect([...sizes].sort()).toEqual([1, 2, 3]);
  });
});
