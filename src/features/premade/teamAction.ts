import type { RoomState } from "@/features/roomsClient";
import { displayName } from "@/features/utils/displayText";

/**
 * Libelle du bouton d'equipe du proprietaire, ou null s'il n'a rien a lancer :
 * aucun theme commun, ou lui-meme n'est pas pret alors qu'il joue. Hors partie,
 * seul un proprietaire que l'equipe attend en a besoin.
 *
 * Partage par la fenetre et le sidecar, pour qu'ils disent la meme chose.
 */
export function teamActionLabel(
  room: RoomState,
  selfId: string | null,
  inChampSelect: boolean
): string | null {
  const themes =
    (room.synergy?.skinLines.length ?? 0) + (room.synergy?.colors.length ?? 0);
  const missing = room.members.filter((m) => !m.isReady);
  const selfMissing = missing.some((m) => m.id === selfId);
  if (!themes || selfMissing === inChampSelect) return null;

  if (missing.length === 0) return "Reroll team";
  if (missing.length > 1) return `Start without ${missing.length} players`;
  return `Start without ${selfMissing ? "me" : displayName(missing[0].name)}`;
}
