import { useEffect } from "react";
import { api } from "@/features/api";
import { roomsClient, type RoomState } from "@/features/roomsClient";
import { useRoomSelection } from "@/features/hooks/useRoomSelection";
import { useToast } from "@/features/hooks/useToast";
import { colorName } from "@/features/utils/colorName";
import { displayName, displaySkinLineName } from "@/features/utils/displayText";

/**
 * Garde le joueur synchronise avec sa room, quelle que soit la page : envoie sa
 * selection, applique les combinaisons recues et annonce ce qui le concerne.
 *
 * Dans AppShell comme `OwnedOptionsConnector` : tant que cela vivait dans la
 * page Premade, changer d'onglet privait le joueur, puis l'equipe, de sa
 * combinaison.
 */
export function RoomSyncConnector() {
  const { showToast } = useToast();
  const selection = useRoomSelection();

  useEffect(() => {
    if (selection) roomsClient.sendSelection(selection);
  }, [selection]);

  useEffect(
    () =>
      roomsClient.onGroupCombo((combo) => {
        // On s'identifie par memberId, jamais par pseudo : ce chemin ecrit dans
        // le client League, et deux joueurs peuvent porter le meme nom.
        const selfId = roomsClient.getMemberId();
        const pick = combo.picks.find((p) => p.memberId === selfId);
        const id = pick?.chromaId || pick?.skinId;
        if (id) {
          api.applySkinId(id).catch((err) => {
            console.error("[Sync] Failed to apply skin", err);
          });
        }

        const mine = !!combo.sourceMemberId && combo.sourceMemberId === selfId;
        // La page Premade l'ecrit deja, avec le nombre de joueurs assortis.
        if (!mine && window.location.hash === "#/premade") return;
        const theme =
          combo.type === "skinLine"
            ? displaySkinLineName(combo.skinLineName)
            : colorName(combo.color ?? "");
        showToast({
          type: mine ? "success" : "info",
          message: mine
            ? `Your suggestion was accepted. Team theme: ${theme}`
            : `Team theme: ${theme}`,
          duration: 3000,
        });
      }),
    [showToast]
  );

  useEffect(() => {
    let previous: RoomState | null = null;
    return roomsClient.subscribe((room) => {
      const selfId = roomsClient.getMemberId();
      const owner = previous?.members.find((m) => m.id === previous?.ownerId);
      if (
        owner &&
        owner.id !== selfId &&
        room?.id === previous?.id &&
        room?.ownerId === selfId
      ) {
        showToast({
          type: "info",
          message: `${displayName(owner.name)} left. You're the room owner now.`,
        });
      }
      previous = room;
    });
  }, [showToast]);

  return null;
}
