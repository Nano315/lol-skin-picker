import { useEffect, useState, type ReactNode } from "react";
import { UserMinus } from "lucide-react";
import fallbackSkin from "/fallback-skin.png?url";
import { Button } from "@/components/ui";
import { api } from "@/features/api";
import { wornOption } from "@/features/premade/roomStatus";
import type { RoomMember } from "@/features/roomsClient";
import { championArtUrl, skinIndexOf } from "@/features/utils/championArt";
import { colorName, solidColor } from "@/features/utils/colorName";
import { displayName, displaySkinLineName } from "@/features/utils/displayText";
import { PlayerRow } from "./PlayerRow";

type RoomPlayerProps = {
  member: RoomMember;
  player: CompanionRoomMember;
  /** Nom exact du skin : connu seulement pour le joueur de cette fenetre. */
  skinName?: string;
  state?: ReactNode;
  /** Vue du chef, sauf sur sa propre ligne. */
  onKick?: () => void;
};

/** La ligne d'un joueur dans la fenetre : `PlayerRow`, plus son skin et les actions du chef. */
export function RoomPlayer({
  member,
  player,
  skinName,
  state,
  onKick,
}: RoomPlayerProps) {
  const { championId, championAlias, skinId } = member;
  const championName = useChampionName(championId, championAlias);
  const worn = wornOption(member);

  const detail = [
    skinName ?? championName,
    !skinName && worn?.skinLineName && displaySkinLineName(worn.skinLineName),
    worn?.auraColor && colorName(worn.auraColor),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <PlayerRow
      player={player}
      detail={
        detail && player.status === "idle" ? `Last game: ${detail}` : detail
      }
      state={state}
      className="glass min-h-12 flex-1 basis-0 gap-3 py-1 pl-28 pr-3 text-sm shadow-none"
      style={
        worn?.auraColor
          ? { borderColor: solidColor(worn.auraColor) }
          : undefined
      }
      image={
        <img
          src={
            championId && skinId && championAlias
              ? championArtUrl(
                  "tiles",
                  championAlias,
                  skinIndexOf(championId, skinId)
                )
              : fallbackSkin
          }
          alt=""
          draggable={false}
          onError={(e) => {
            e.currentTarget.src = fallbackSkin;
          }}
          className="absolute inset-y-0 left-0 h-full w-24 object-cover object-[50%_25%] [mask-image:linear-gradient(to_right,black_60%,transparent)]"
        />
      }
    >
      {onKick && (
        <Button
          variant="ghost"
          size="icon"
          onClick={onKick}
          title={`Remove ${player.name}`}
          aria-label={`Remove ${player.name}`}
          className="enabled:hover:text-danger"
          icon={<UserMinus className="h-4 w-4" aria-hidden />}
        />
      )}
    </PlayerRow>
  );
}

/** Nom affiche d'un champion : la room n'en transmet que l'alias, "MonkeyKing" pour Wukong. */
function useChampionName(championId: number, alias: string): string {
  const [known, setKnown] = useState({ championId: 0, name: "" });

  useEffect(() => {
    if (!championId) return;
    let active = true;
    void api.getChampionName(championId).then((name) => {
      if (active) setKnown({ championId, name });
    });
    return () => {
      active = false;
    };
  }, [championId]);

  if (known.championId !== championId) return "";
  return known.name || displayName(alias, "");
}
