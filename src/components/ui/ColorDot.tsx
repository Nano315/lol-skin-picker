import { solidColor } from "@/features/utils/colorName";

/** Pastille d'une couleur de theme ou de chroma, toujours a cote de son nom. */
export default function ColorDot({ color }: { color?: string | null }) {
  return (
    <span
      className="h-3.5 w-3.5 shrink-0 rounded-full bg-white/10 ring-1 ring-white/35"
      style={color ? { backgroundColor: solidColor(color) } : undefined}
      aria-hidden
    />
  );
}
