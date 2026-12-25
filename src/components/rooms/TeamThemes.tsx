import { useState } from "react";
import { Check, ChevronDown, ChevronUp, ThumbsUp } from "lucide-react";
import { Button, Chip, ColorDot } from "@/components/ui";
import { teamThemes, type TeamTheme } from "@/features/premade/roomStatus";
import { roomsClient, type RoomState } from "@/features/roomsClient";
import { displayName, listNames } from "@/features/utils/displayText";
import { cn } from "@/lib/utils";

/** Au-dela, "More" : la liste doit tenir sur une ligne dans la plus petite fenetre. */
const SHOWN = 4;

/** Celui qui est applique, puis les plus demandes : a garder sous les yeux. */
const weight = (theme: TeamTheme) => (theme.active ? 99 : theme.voters.length);

/**
 * Themes que l'equipe peut partager, le plus partage d'abord. Un clic du chef
 * l'applique ; un clic d'un autre joueur vote pour lui.
 */
export function TeamThemes({
  room,
  selfId,
}: {
  room: RoomState;
  selfId: string | null;
}) {
  const [expanded, setExpanded] = useState(false);

  const isOwner = room.ownerId === selfId;
  const owner = displayName(room.members.find((m) => m.id === room.ownerId)?.name);
  const themes = teamThemes(room, selfId);
  const hidden = themes.length - SHOWN;

  let shown = themes;
  if (!expanded && hidden > 0) {
    const kept = [...themes]
      .sort((a, b) => weight(b) - weight(a))
      .slice(0, SHOWN);
    shown = themes.filter((t) => kept.includes(t));
  }

  const action = (theme: TeamTheme) => {
    if (isOwner) return `Give everyone ${theme.label}`;
    if (!theme.mine) return "You don't own a skin for this theme";
    return theme.voted ? "Take your vote back" : `Vote for ${theme.label}`;
  };

  return (
    <section aria-label="Team theme" className="flex flex-col gap-2">
      <p className="m-0 text-sm text-muted">
        <span className="mr-3 font-semibold text-white">Team theme</span>
        {!isOwner
          ? `Click the one you'd like. ${owner} sees the votes and decides.`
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
            aria-pressed={isOwner ? theme.active : theme.voted}
            disabled={!isOwner && !theme.mine}
            title={
              theme.voters.length
                ? `${action(theme)}. Voted by ${listNames(theme.voters)}.`
                : action(theme)
            }
            onClick={() =>
              isOwner
                ? roomsClient.applyTheme(theme)
                : roomsClient.voteTheme(theme.voted ? undefined : theme)
            }
          >
            {theme.active && <Check className="h-4 w-4" aria-hidden />}
            {theme.color && <ColorDot color={theme.color} />}
            {theme.label}
            <span className={theme.active ? undefined : "text-muted"}>
              {theme.count} of {room.members.length}
            </span>
            {theme.voters.length > 0 && (
              <span className="flex items-center gap-1 font-semibold text-accent-light">
                <ThumbsUp
                  className={cn("h-4 w-4", theme.voted && "fill-current")}
                  aria-hidden
                />
                <span aria-hidden>{theme.voters.length}</span>
                <span className="sr-only">
                  {theme.voters.length > 1
                    ? `${theme.voters.length} votes`
                    : "1 vote"}
                </span>
              </span>
            )}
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
