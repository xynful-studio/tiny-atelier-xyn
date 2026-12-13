export const AVATARS = [
  { id: "a1", label: "Flower", hue: 350 },
  { id: "a2", label: "Moon", hue: 265 },
  { id: "a3", label: "Feather", hue: 200 },
  { id: "a4", label: "Leaf", hue: 150 },
  { id: "a5", label: "Star", hue: 85 },
  { id: "a6", label: "Bird", hue: 30 },
  { id: "a7", label: "Fish", hue: 225 },
  { id: "a8", label: "Sun", hue: 60 },
  { id: "a9", label: "Shell", hue: 320 },
  { id: "a10", label: "Sprout", hue: 125 },
  { id: "a11", label: "Gem", hue: 290 },
  { id: "a12", label: "Palette", hue: 10 },
] as const;

export type AvatarId = (typeof AVATARS)[number]["id"];

export const DEFAULT_AVATAR: AvatarId = "a1";

export function isAvatarId(value: string): value is AvatarId {
  return AVATARS.some((a) => a.id === value);
}
