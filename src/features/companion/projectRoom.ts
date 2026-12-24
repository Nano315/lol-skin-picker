import type { RoomState } from "@/features/roomsClient";
import { roomPlayers, roomSentence } from "@/features/premade/roomStatus";
import { teamActionLabel } from "@/features/premade/teamAction";

/**
 * Projette la room complete vers la vue reduite consommee par le sidecar.
 *
 * On ne relaie ni `options[]` ni les themes : le sidecar dit ou en est l'equipe,
 * et `options[]` represente l'essentiel du poids d'un room-state.
 */
export function projectRoomForCompanion(
  room: RoomState | null | undefined,
  selfId: string | null
): CompanionRoomState | null {
  if (!room) return null;

  // Le sidecar n'est ouvert que pendant la selection des champions.
  const inChampSelect = true;
  const isOwner = !!selfId && room.ownerId === selfId;

  return {
    sentence: roomSentence(room, selfId, inChampSelect),
    members: roomPlayers(room, selfId, inChampSelect),
    teamAction: isOwner ? teamActionLabel(room, selfId, inChampSelect) : null,
  };
}
