// src/components/RoomMemberCard.tsx
import { Crown, Lock, UserMinus, UserPlus } from "lucide-react";
import { Button } from "@/components/ui";
import { useChromaColor } from "@/features/hooks/useChromaColor";
import type { RoomMember } from "@/features/roomsClient";
import { colorName } from "@/features/utils/colorName";
import { displayName } from "@/features/utils/displayText";
import { championArtUrl, skinIndexOf } from "@/features/utils/championArt";
import fallbackSkin from "/fallback-skin.png?url";

type Props = {
  member?: RoomMember;
  /** 0..4 => slot1..slot5 */
  slotIndex: number;
  suggestedSkinId?: number;
  suggestedChromaId?: number;
  onApplySuggestion?: () => void;
  /** True when this card represents the room owner. Shows a crown badge. */
  isOwner?: boolean;
  /** When provided, renders a kick button on hover; called with the member. */
  onKick?: (member: RoomMember) => void;
  /** Place vide : ouvre l'invitation. */
  onInvite: () => void;
};

export function RoomMemberCard({
  member,
  slotIndex,
  suggestedSkinId,
  suggestedChromaId,
  onApplySuggestion,
  isOwner = false,
  onKick,
  onInvite,
}: Props) {
  const isOccupied = !!member;

  // Valeurs "safe" pour les hooks & calculs
  const championId = member?.championId ?? 0;
  const skinId = member?.skinId ?? 0;
  const chromaId = member?.chromaId ?? 0;
  const championAlias = member?.championAlias ?? "";

  // Hook toujours appele, jamais conditionnel
  const chromaColor = useChromaColor({
    championId,
    skinId,
    chromaId,
  });

  // Calculate suggestion color if present - use suggested skinId, not member's current skin
  const suggestionColor = useChromaColor({
    championId,
    skinId: suggestedSkinId ?? skinId,
    chromaId: suggestedChromaId ?? 0,
  });

  // Gestion d'erreur pour charger l'image par defaut si le calcul d'URL echoue
  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    e.currentTarget.src = fallbackSkin;
  };

  // Portrait loading screen
  let portraitUrl = "";
  if (championId && skinId && championAlias) {
    portraitUrl = championArtUrl(
      "loading",
      championAlias,
      skinIndexOf(championId, skinId)
    );
  }
  const displayedSkin = portraitUrl || fallbackSkin;

  const classes = [
    "room-member-card",
    "group/card",
    `room-member-card--slot-${slotIndex + 1}`,
    !isOccupied ? "room-member-card--empty" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={classes}
      style={{
        backgroundColor: chromaColor ?? undefined,
        transition: "background-color 0.5s ease, border-color 0.5s ease",
        borderColor: chromaColor ? "rgba(255,255,255,0.2)" : undefined,
        position: 'relative'
      }}
    >
      <div className="room-member-skin relative">
        <img
          src={displayedSkin}
          alt={isOccupied ? member!.name : ""}
          className="room-member-skin-img"
          onError={handleImgError}
        />
        {/* Suggestion recue par le chef. Posee sur l'image : la carte ne
            change pas de taille quand elle arrive. */}
        {!!suggestedChromaId && onApplySuggestion && suggestionColor && (
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 bg-black/75 p-2.5 text-center">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
              <span
                aria-hidden
                className="h-3 w-3 shrink-0 rounded-full ring-1 ring-white/60"
                style={{ backgroundColor: suggestionColor }}
              />
              Suggests {colorName(suggestionColor)}
            </span>
            <Button
              size="sm"
              onClick={onApplySuggestion}
              aria-label={`Apply ${member!.name}'s suggestion`}
            >
              Apply
            </Button>
          </div>
        )}
      </div>

      {isOccupied ? (
        <div className="room-member-name-wrapper">
          {/* Pseudo fourni par un pair via le serveur : borne a l'affichage
              pour qu'une chaine demesuree ne defigure pas la room. */}
          <span className="room-member-name" title={member!.name}>
            {displayName(member!.name)}
          </span>
          {member!.isReady &&
            member!.championId > 0 &&
            member!.options?.length === 0 && (
              <span className="block text-[11px] text-white/80">
                No skin for this champion
              </span>
            )}
        </div>
      ) : (
        // `after:` etend la zone cliquable a toute la carte.
        <button
          type="button"
          onClick={onInvite}
          className="flex items-center justify-center gap-1.5 py-1.5 text-sm font-semibold text-white/80 transition-colors after:absolute after:inset-0 after:rounded-[20px] hover:text-white focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent-strong/90"
        >
          <UserPlus className="h-4 w-4 shrink-0" aria-hidden />
          Invite a friend
        </button>
      )}

      {/* Skin held badge — visible to everyone, neutral wording so it reads as
          a status pill rather than a flag. */}
      {isOccupied && member!.lockedSkin && (
        <span
          title="Keeps this skin"
          aria-label="Keeps this skin"
          className="absolute left-2 top-2 z-[5] flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-black/55 text-white/80 backdrop-blur"
        >
          <Lock className="h-3 w-3" aria-hidden />
        </span>
      )}

      {/* Owner crown — visible to everyone so the leader is recognizable at
          a glance. Sits opposite the lock badge when both are present. */}
      {isOccupied && isOwner && (
        <span
          title="Room owner"
          aria-label="Room owner"
          className="absolute right-2 top-2 z-[5] flex h-6 w-6 items-center justify-center rounded-full border border-amber-300/40 bg-amber-500/25 text-amber-200 backdrop-blur"
        >
          <Crown className="h-3 w-3" aria-hidden />
        </span>
      )}

      {/* Kick button — only the room owner sees it, only on other members'
          cards. Triggers a confirmation modal upstream rather than removing
          immediately. */}
      {isOccupied && onKick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onKick(member!);
          }}
          title={`Remove ${member!.name}`}
          aria-label={`Remove ${member!.name}`}
          className="absolute bottom-2 right-2 z-[6] flex h-7 w-7 items-center justify-center rounded-full border border-rose-300/30 bg-rose-500/30 text-rose-100 opacity-0 transition-opacity duration-150 hover:bg-rose-500/55 group-hover/card:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/60"
        >
          <UserMinus className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}
