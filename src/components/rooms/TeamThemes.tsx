import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { Button, Chip, ColorDot } from "@/components/ui";
import { useToast } from "@/features/hooks/useToast";
import { teamThemes, type TeamTheme } from "@/features/premade/roomStatus";
import { roomsClient, type RoomState } from "@/features/roomsClient";
import { displayName } from "@/features/utils/displayText";

/** Au-dela, "More" : la liste doit tenir sur une ligne dans la plus petite fenetre. */
const SHOWN = 4;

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
      <p className="m-0 text-sm text-muted">
        <span className="mr-3 font-semibold text-white">Team theme</span>
        {!isOwner
          ? `${owner} picks the theme. Click one to suggest it.`
          : themes.some((t) => t.active)
            ? "Click another one to change it for everyone."
            : "The best match is applied once everyone is ready."}
      </p>
      {/* `p-1` : place de l'anneau de focus, que le defilement couperait. */}
      <div className="-m-1 flex max-h-44 flex-wrap gap-2 overflow-y-auto p-1">
        {themes.length === 0 && (
          // Meme hauteur qu'une pastille : rien ne bouge quand elles arrivent.
          <p className="m-0 flex h-8 items-center text-sm text-muted">
            {room.members.every((m) => m.isReady)
              ? "Nothing in common this time."
              : "Themes show up here once two players share one."}
          </p>
        )}
        {shown.map((theme) => (
          <Chip
            key={theme.key}
            tone={theme.active ? "active" : "neutral"}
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
          >
            {suggesting === theme.key ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              theme.active && <Check className="h-4 w-4" aria-hidden />
            )}
            {theme.color && <ColorDot color={theme.color} />}
            {theme.label}
            <span className={theme.active ? undefined : "text-muted"}>
              {theme.count} of {room.members.length}
            </span>
          </Chip>
        ))}
        {hidden > 0 && (
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            icon={
              expanded ? (
                <ChevronDown className="h-4 w-4" aria-hidden />
              ) : (
                <ChevronUp className="h-4 w-4" aria-hidden />
              )
            }
          >
            {expanded ? "Less" : `More (${hidden})`}
          </Button>
        )}
      </div>
    </section>
  );
}
