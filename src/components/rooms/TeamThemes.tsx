import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { useToast } from "@/features/hooks/useToast";
import { teamThemes, type TeamTheme } from "@/features/premade/roomStatus";
import { roomsClient, type RoomState } from "@/features/roomsClient";
import { displayName } from "@/features/utils/displayText";
import { cn } from "@/lib/utils";
import { ColorDot } from "./ColorDot";

/** Au-dela, "More" : la liste doit tenir sur une ligne dans la plus petite fenetre. */
const SHOWN = 4;

const CHIP =
  "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-strong/90 focus-visible:ring-offset-2 focus-visible:ring-offset-bg disabled:cursor-not-allowed disabled:opacity-50";
const CHIP_IDLE =
  "border-white/10 bg-white/[0.05] text-white/90 enabled:hover:border-white/25 enabled:hover:bg-white/[0.1]";

/**
 * Themes que l'equipe peut partager, le plus partage d'abord. Un clic du chef
 * l'applique ; un clic d'un autre joueur le lui suggere.
 */
export function TeamThemes({
  room,
  selfId,
}: {
  room: RoomState;
  selfId: string | null;
}) {
  const { showToast } = useToast();
  const [expanded, setExpanded] = useState(false);
  const [suggesting, setSuggesting] = useState<string | null>(null);

  const isOwner = room.ownerId === selfId;
  const owner = displayName(room.members.find((m) => m.id === room.ownerId)?.name);
  const themes = teamThemes(room, selfId);
  const hidden = themes.length - SHOWN;

  let shown = themes;
  if (!expanded && hidden > 0) {
    shown = themes.slice(0, SHOWN);
    // Le theme applique reste visible, meme moins partage que les premiers.
    const active = themes.find((t) => t.active);
    if (active && !shown.includes(active)) shown[SHOWN - 1] = active;
  }

  const suggest = async (theme: TeamTheme) => {
    // Une suggestion designe un skin du joueur (cf. `suggestedTheme`).
    const option = room.members
      .find((m) => m.id === selfId)
      ?.options?.find((o) =>
        theme.color
          ? o.auraColor === theme.color
          : o.skinLineId === theme.skinLineId && !o.chromaId
      );
    if (!option) return;
    setSuggesting(theme.key);
    const { success } = await roomsClient.suggestColor(
      option.skinId,
      option.chromaId
    );
    setSuggesting(null);
    showToast(
      success
        ? { type: "success", message: `${owner} sees your suggestion: ${theme.label}.` }
        : { type: "error", message: "Your suggestion didn't get through. Try again." }
    );
  };

  return (
    <section aria-label="Team theme" className="flex flex-col gap-2">
      <p className="m-0 text-sm text-white/75">
        <span className="mr-3 font-semibold text-white">Team theme</span>
        {!isOwner
          ? `${owner} picks the theme. Click one to suggest it.`
          : themes.some((t) => t.active)
            ? "Click another one to change it for everyone."
            : "The best match is applied once everyone is ready."}
      </p>
      <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto p-0.5">
        {themes.length === 0 && (
          // Meme hauteur qu'une pastille : rien ne bouge quand elles arrivent.
          <p className="m-0 flex h-9 items-center text-sm text-muted">
            {room.members.every((m) => m.isReady)
              ? "Nothing in common this time."
              : "Themes show up here once two players share one."}
          </p>
        )}
        {shown.map((theme) => (
          <button
            key={theme.key}
            type="button"
            aria-pressed={theme.active}
            disabled={!isOwner && (!theme.mine || suggesting !== null)}
            title={
              isOwner
                ? `Give everyone ${theme.label}`
                : theme.mine
                  ? `Suggest it to ${owner}`
                  : "You don't own a skin for this theme"
            }
            onClick={() =>
              isOwner ? roomsClient.applyTheme(theme) : void suggest(theme)
            }
            className={cn(
              CHIP,
              theme.active
                ? "border-white/30 bg-accent-cta text-white shadow-accent-glow"
                : CHIP_IDLE
            )}
          >
            {suggesting === theme.key ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              theme.active && <Check className="h-4 w-4" aria-hidden />
            )}
            {theme.color && <ColorDot color={theme.color} />}
            {theme.label}
            <span className={theme.active ? "text-white" : "text-white/75"}>
              {theme.count} of {room.members.length}
            </span>
          </button>
        ))}
        {hidden > 0 && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className={cn(CHIP, "border-transparent text-white/80 hover:text-white")}
          >
            {expanded ? "Less" : `More (${hidden})`}
            {expanded ? (
              <ChevronDown className="h-4 w-4" aria-hidden />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden />
            )}
          </button>
        )}
      </div>
    </section>
  );
}
