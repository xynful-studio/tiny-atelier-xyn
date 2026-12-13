import {
  Bird,
  Feather,
  Fish,
  Flower2,
  Gem,
  Leaf,
  Moon,
  Palette,
  Shell,
  Sprout,
  Star,
  Sun,
  type LucideIcon,
} from "lucide-react";

import { AVATARS, DEFAULT_AVATAR, type AvatarId } from "@/lib/avatars";
import { cn } from "@/lib/utils";

const ICONS: Record<AvatarId, LucideIcon> = {
  a1: Flower2,
  a2: Moon,
  a3: Feather,
  a4: Leaf,
  a5: Star,
  a6: Bird,
  a7: Fish,
  a8: Sun,
  a9: Shell,
  a10: Sprout,
  a11: Gem,
  a12: Palette,
};

export function AvatarBadge({ avatar, className }: { avatar: string; className?: string }) {
  const def = AVATARS.find((a) => a.id === avatar) ?? AVATARS.find((a) => a.id === DEFAULT_AVATAR);
  if (!def) return null;
  const Icon = ICONS[def.id];
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-paper-foreground",
        className,
      )}
      style={{
        background: `linear-gradient(140deg, oklch(0.86 0.11 ${def.hue}), oklch(0.68 0.15 ${def.hue + 40}))`,
      }}
    >
      <Icon className="size-[55%]" aria-hidden="true" />
    </span>
  );
}

export function AvatarPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: AvatarId) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Avatar" className="grid grid-cols-6 gap-2">
      {AVATARS.map((a) => (
        <button
          key={a.id}
          type="button"
          role="radio"
          aria-checked={value === a.id}
          aria-label={a.label}
          onClick={() => onChange(a.id)}
          className={cn(
            "flex aspect-square items-center justify-center rounded-full border-2 border-transparent p-0.5 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
            value === a.id && "border-primary",
          )}
        >
          <AvatarBadge avatar={a.id} className="size-full" />
        </button>
      ))}
    </div>
  );
}
