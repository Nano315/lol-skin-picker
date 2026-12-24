// src/features/hooks/useInvitations.ts
import { useSyncExternalStore } from "react";
import { roomsClient } from "../roomsClient";
import {
  invitationStore,
  type Invitation,
  type SentInvite,
} from "../invitations/invitationStore";
import type { OnlineFriend } from "../types";

/** Invitations recues, la plus recente en dernier (cf. IdentityConnector). */
export function useReceivedInvites(): Invitation[] {
  return useSyncExternalStore(
    invitationStore.subscribe,
    invitationStore.getInvitations
  );
}

/** Invitations envoyees pour cette room : une nouvelle room repart de zero. */
export function useSentInvites(roomCode: string | undefined): SentInvite[] {
  const sent = useSyncExternalStore(
    invitationStore.subscribe,
    invitationStore.getSent
  );
  return sent.filter((i) => i.roomCode === roomCode);
}

export function sendInvite(friend: OnlineFriend, roomCode: string): void {
  // Notee avant l'envoi : hors ligne, l'echec revient aussitot.
  invitationStore.addSent(friend, roomCode);
  roomsClient.sendRoomInvite(friend.puuid, roomCode);
}
