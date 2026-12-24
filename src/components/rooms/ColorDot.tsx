import { solidColor } from "@/features/utils/colorName";

/** Pastille d'une couleur de theme, toujours a cote de son nom. */
export function ColorDot({ color }: { color: string }) {
  return (
    <span
      className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-white/60"
      style={{ backgroundColor: solidColor(color) }}
      aria-hidden
    />
  );
}
