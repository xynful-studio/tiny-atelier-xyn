import type { Rarity } from "@/lib/game";

// Placeholder art: a small generated painting per card, stable for a given seed.
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CHROMA: Record<Rarity, number> = {
  common: 0.05,
  uncommon: 0.09,
  rare: 0.13,
  epic: 0.17,
  legendary: 0.15,
};

const n = (value: number) => value.toFixed(1);

export function CardArt({ seed, rarity }: { seed: number; rarity: Rarity }) {
  const rand = mulberry32(seed * 7919 + 13);
  const c = CHROMA[rarity];
  const hue = rarity === "legendary" ? 70 + rand() * 30 : rand() * 360;
  const hue2 = hue + 30 + rand() * 60;
  const hue3 = hue + 150 + rand() * 60;
  const id = `art-${seed}-${rarity}`;

  const cx = 30 + rand() * 40;
  const cy = 48 + rand() * 22;
  const petals = 5 + Math.floor(rand() * 8);
  const petalLen = 16 + rand() * 12;
  const petalWidth = 4 + rand() * 6;
  const spin = rand() * 360;
  const moonX = 15 + rand() * 70;
  const moonY = 14 + rand() * 20;
  const moonR = 7 + rand() * 9;
  const hills = [0, 1, 2].map((i) => ({
    y: 78 + i * 9 + rand() * 4,
    bend: 8 + rand() * 14,
    shift: rand() * 40 - 20,
  }));
  const dots = Array.from({ length: 10 + Math.floor(rand() * 10) }, () => ({
    x: rand() * 100,
    y: rand() * 70,
    r: 0.4 + rand() * 1.1,
  }));

  return (
    <svg
      viewBox="0 0 100 110"
      preserveAspectRatio="xMidYMid slice"
      className="block h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={`oklch(0.42 ${c} ${n(hue)})`} />
          <stop offset="1" stopColor={`oklch(0.72 ${c} ${n(hue2)})`} />
        </linearGradient>
      </defs>
      <rect width="100" height="110" fill={`url(#${id})`} />
      {dots.map((d, i) => (
        <circle key={i} cx={n(d.x)} cy={n(d.y)} r={n(d.r)} fill="oklch(0.97 0.03 90 / 0.7)" />
      ))}
      <circle cx={n(moonX)} cy={n(moonY)} r={n(moonR)} fill={`oklch(0.93 ${c * 0.6} ${n(hue3)})`} />
      {hills.map((h, i) => (
        <path
          key={i}
          d={`M-10 ${n(h.y)} Q ${n(50 + h.shift)} ${n(h.y - h.bend)} 110 ${n(h.y)} V120 H-10 Z`}
          fill={`oklch(${n(0.38 - i * 0.07)} ${c} ${n(hue + 20 * i)})`}
        />
      ))}
      <path
        d={`M${n(cx)} ${n(cy)} Q ${n(cx + 4)} ${n(cy + 25)} ${n(cx)} 112`}
        stroke={`oklch(0.3 ${c} ${n(hue + 120)})`}
        strokeWidth="1.6"
        fill="none"
      />
      <g transform={`translate(${n(cx)} ${n(cy)}) rotate(${n(spin)})`}>
        {Array.from({ length: petals }, (_, i) => (
          <ellipse
            key={i}
            cx="0"
            cy={n(-petalLen / 2 - 2)}
            rx={n(petalWidth)}
            ry={n(petalLen / 2)}
            transform={`rotate(${n((360 / petals) * i)})`}
            fill={`oklch(0.86 ${c + 0.04} ${n(hue3 + (i % 2) * 18)} / 0.9)`}
          />
        ))}
        <circle r={n(petalWidth * 0.8)} fill={`oklch(0.8 0.14 ${n(hue + 80)})`} />
      </g>
    </svg>
  );
}
