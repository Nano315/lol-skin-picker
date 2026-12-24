import { useEffect, useState } from "react";
import { api } from "@/features/api";
import { solidColor } from "@/features/utils/colorName";
import { extractChromaColor } from "@/features/utils/displayText";
import { cn } from "@/lib/utils";

type Chroma = { id: number; name: string };

type ChromaBallsProps = {
  championId: number;
  skinId: number;
  chromas: Chroma[];
  currentChromaId: number;
  onSelect: (chromaId: number) => void;
  /** Opt-out of selection while the app is busy elsewhere. */
  disabled?: boolean;
};

/**
 * Sélecteur de chromas. "Default" = base (pas de chroma), puis une pastille
 * par chroma de la palette.
 *
 * On batch-fetch les couleurs via une seule IPC pour éviter N requêtes
 * CommunityDragon quand un skin a 8+ chromas.
 */
export default function ChromaBalls({
  championId,
  skinId,
  chromas,
  currentChromaId,
  onSelect,
  disabled = false,
}: ChromaBallsProps) {
  const [colors, setColors] = useState<Record<number, string | null>>({});

  useEffect(() => {
    let cancelled = false;
    if (!championId || !skinId || chromas.length === 0) {
      setColors({});
      return;
    }
    api
      .getSkinChromaColors(championId, skinId)
      .then((map) => {
        if (!cancelled) setColors(map);
      })
      .catch(() => {
        if (!cancelled) setColors({});
      });
    return () => {
      cancelled = true;
    };
  }, [championId, skinId, chromas.length]);

  if (chromas.length === 0) return null;

  return (
    <div
      className="inline-flex flex-wrap rounded-2xl border border-white/10 bg-black/50 p-0.5"
      role="group"
      aria-label="Chroma palette"
    >
      <Ball
        label="Default"
        isBase
        active={!currentChromaId}
        disabled={disabled}
        onClick={() => onSelect(skinId)}
      />
      {chromas.map((c) => (
        <Ball
          key={c.id}
          label={extractChromaColor(c.name)}
          color={colors[c.id]}
          active={c.id === currentChromaId}
          disabled={disabled}
          onClick={() => onSelect(c.id)}
        />
      ))}
    </div>
  );
}

function Ball({
  label,
  color,
  active,
  disabled,
  isBase = false,
  onClick,
}: {
  label: string;
  color?: string | null;
  active: boolean;
  disabled: boolean;
  isBase?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      aria-label={label}
      title={label}
      className="group flex h-8 w-8 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        className={cn(
          "h-[22px] w-[22px] rounded-full bg-white/10 transition-[transform,box-shadow] duration-150 group-enabled:group-hover:scale-110",
          // Un anneau, pas une bordure : elle decalerait le degrade de "Default"
          // et laisserait une arete dans le rond.
          active
            ? "ring-2 ring-white ring-offset-2 ring-offset-bg"
            : "ring-1 ring-white/35 group-enabled:group-hover:ring-white",
          isBase &&
            "bg-[linear-gradient(135deg,theme(colors.ink)_50%,theme(colors.bg)_50%)]"
        )}
        style={color ? { background: solidColor(color) } : undefined}
      />
    </button>
  );
}
