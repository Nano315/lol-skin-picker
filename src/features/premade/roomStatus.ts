import type {
  GroupSkinOption,
  RoomMember,
  RoomState,
  ThemeVote,
} from "@/features/roomsClient";
import { colorName } from "@/features/utils/colorName";
import {
  displayName,
  displaySkinLineName,
  listNames,
} from "@/features/utils/displayText";

/**
 * Ou en est l'equipe : qui on attend, et quels themes elle peut partager. La
 * fenetre et le sidecar lisent la meme reponse.
 */

/** Une gamme de skins (`skinLineId`) ou une couleur de chroma (`color`). */
export type TeamTheme = ThemeVote & {
  key: string;
  label: string;
  /** Joueurs qui peuvent le porter. */
  count: number;
  /** Le joueur de cette fenetre en fait partie. */
  mine: boolean;
  /** Applique a l'equipe en ce moment. */
  active: boolean;
  /** Pseudos de ceux qui le demandent. */
  voters: string[];
  /** Le joueur de cette fenetre en fait partie. */
  voted: boolean;
};

/**
 * Entre deux parties, la room garde les derniers choix de chacun : ils ne
 * disent rien de la prochaine.
 */
function isBetweenGames(
  { members }: RoomState,
  selfId: string | null,
  inChampSelect: boolean
): boolean {
  if (inChampSelect) return false;
  return (
    members.some((m) => m.id === selfId && m.isReady) ||
    members.every((m) => !m.championId)
  );
}

function playerStatus(
  member: RoomMember,
  betweenGames: boolean
): CompanionRoomMember["status"] {
  if (member.away) return "away";
  if (betweenGames) return "idle";
  if (!member.championId) return "choosing";
  if (!member.isReady) return "loading";
  return member.options?.length === 0 ? "no-skin" : "ready";
}

export function roomPlayers(
  room: RoomState,
  selfId: string | null,
  inChampSelect: boolean
): CompanionRoomMember[] {
  const betweenGames = isBetweenGames(room, selfId, inChampSelect);
  return room.members.map((m) => ({
    id: m.id,
    // Borne ici, une fois : c'est la valeur bornee qui traverse le relais IPC.
    // `truncate` en CSS ne protege pas d'un pseudo demesure envoye par un pair.
    name: displayName(m.name),
    isSelf: m.id === selfId,
    isOwner: m.id === room.ownerId,
    lockedSkin: m.lockedSkin === true,
    status: playerStatus(m, betweenGames),
  }));
}

/** Skin porte par ce joueur, avec sa gamme et sa couleur. */
export function wornOption(member: RoomMember): GroupSkinOption | undefined {
  return member.options?.find(
    (o) => o.skinId === member.skinId && o.chromaId === member.chromaId
  );
}

/** Tous les themes que la room peut partager, le plus partage d'abord. */
export function teamThemes(
  { members, synergy, activeSynergy }: RoomState,
  selfId: string | null
): TeamTheme[] {
  const players = (ids: string[], isVote: (vote: ThemeVote) => boolean) => {
    const voters = members.filter((m) => m.vote && isVote(m.vote));
    return {
      count: ids.length,
      mine: !!selfId && ids.includes(selfId),
      voters: voters.map((m) => (m.id === selfId ? "you" : displayName(m.name))),
      voted: voters.some((m) => m.id === selfId),
    };
  };
  return [
    ...(synergy?.skinLines ?? []).map((s) => ({
      key: `line-${s.skinLineId}`,
      label: displaySkinLineName(s.skinLineName),
      skinLineId: s.skinLineId,
      active:
        activeSynergy?.type === "skinLine" &&
        activeSynergy.skinLineId === s.skinLineId,
      ...players(s.members, (vote) => vote.skinLineId === s.skinLineId),
    })),
    ...(synergy?.colors ?? []).map((s) => ({
      key: s.color,
      label: colorName(s.color),
      color: s.color,
      active:
        activeSynergy?.type === "sameColor" && activeSynergy.color === s.color,
      ...players(s.members, (vote) => vote.color === s.color),
    })),
    // Tri stable : a egalite, les gammes restent devant, comme pour le serveur.
  ].sort((a, b) => b.count - a.count);
}

function names(members: RoomMember[], selfId: string | null): string {
  if (members.length > 2) return `${members.length} players`;
  return listNames(
    members.map((m) => (m.id === selfId ? "you" : displayName(m.name)))
  );
}

/** Ce que l'equipe attend, ou ce qui vient de se passer. */
export function roomSentence(
  room: RoomState,
  selfId: string | null,
  inChampSelect: boolean
): string {
  const { members } = room;
  if (members.length < 2) return "Invite a friend to match your skins.";
  if (isBetweenGames(room, selfId, inChampSelect))
    return "Waiting for champion select. The best team theme is applied once everyone locks in.";

  const themes = teamThemes(room, selfId);
  const active = themes.find((t) => t.active);
  if (active) {
    // Compte ceux qui le portent vraiment : un joueur qui garde son skin, ou a
    // qui LoL l'a refuse, n'en est pas.
    const wearing = members.filter((m) => {
      const worn = wornOption(m);
      return active.color
        ? worn?.auraColor === active.color
        : worn?.skinLineId === active.skinLineId;
    }).length;
    return `Team theme applied: ${active.label}.${
      wearing ? ` ${wearing} of ${members.length} players have it.` : ""
    }`;
  }

  const missing = members.filter((m) => !m.isReady);
  if (missing.length) {
    const ready = `${members.length - missing.length} of ${members.length} ready.`;
    const away = missing.filter((m) => m.away);
    const choosing = missing.filter((m) => !m.away && !m.championId);
    if (choosing.length)
      return `Waiting for ${names(choosing, selfId)} to lock in. ${ready}`;
    if (away.length)
      return `Waiting for ${names(away, selfId)} to reconnect. ${ready}`;
    return `Loading skins for ${names(missing, selfId)}. ${ready}`;
  }

  return themes.length
    ? "Everyone's ready."
    : "No shared theme this time. Everyone keeps their own skin.";
}
