// src/features/invitations/invitationStore.ts
/**
 * Global store for room invitations, received and sent.
 * Uses a pub/sub pattern to notify subscribers of changes.
 */

import type { InviteFailureReason, OnlineFriend } from "../types";
import { inviteErrorMessages } from "../utils/errorMessages";

export interface Invitation {
  fromPuuid: string;
  fromName: string;
  roomCode: string;
  receivedAt: number;
}

/** Derniere invitation envoyee a un ami. */
export interface SentInvite {
  puuid: string;
  name: string;
  roomCode: string;
  status: "pending" | "sent" | "declined" | "failed";
  error?: InviteFailureReason;
  /** Trop tot pour reinviter cet ami. */
  cooling: boolean;
}

/** Ce que l'ami a repondu, ou pourquoi il n'a rien recu. */
export function inviteAnswer({ status, error }: SentInvite): string {
  if (status === "sent") return "No answer yet";
  if (status === "declined") return "Declined";
  if (status === "failed")
    return inviteErrorMessages[error ?? ""] ?? "Not sent. Try again.";
  return "";
}

type Listener = () => void;

/** Le serveur refuse de reinviter le meme ami pendant 10 s ; la marge couvre le trajet. */
const COOLDOWN_MS = 10_500;

/**
 * Plafond de la file d'invitations recues.
 *
 * 5 est genereux au regard de l'usage reel (une room fait 5 joueurs) tout en
 * bornant le harcelement : au-dela, l'UI ne peut plus etre noyee.
 */
const MAX_PENDING_INVITATIONS = 5;

class InvitationStore {
  private invitations: Invitation[] = [];
  private sent: SentInvite[] = [];
  private cooldowns = new Map<string, ReturnType<typeof setTimeout>>();
  /** Room d'un lien d'invitation, tant que le joueur n'a pas pu y entrer. */
  private linkedRoom: string | null = null;
  private listeners = new Set<Listener>();

  private notify() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  // Fonctions flechees : `useSyncExternalStore` les appelle sans `this`.
  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getInvitations = (): Invitation[] => this.invitations;

  getSent = (): SentInvite[] => this.sent;

  getLinkedRoom = (): string | null => this.linkedRoom;

  setLinkedRoom(roomCode: string | null): void {
    this.linkedRoom = roomCode;
    this.notify();
  }

  // --- Invitations recues ---

  addInvitation(invitation: Invitation): void {
    // La derniere invitation d'un ami remplace la precedente : il a pu changer
    // de room entre-temps.
    const others = this.invitations.filter(
      (i) => i.fromPuuid !== invitation.fromPuuid
    );
    // File bornee. La deduplication par expediteur ci-dessus limite deja un
    // spammeur unique a une entree, mais l'autorisation d'inviter repose sur une
    // liste d'amis AUTO-DECLAREE cote serveur : un attaquant peut se declarer
    // ami depuis autant de puuid distincts qu'il veut et remplir la file.
    // Au-dela du plafond on ignore les nouvelles invitations plutot que
    // d'evincer les anciennes : un flood ne doit pas pouvoir chasser une
    // invitation legitime.
    if (others.length >= MAX_PENDING_INVITATIONS) return;
    this.invitations = [...others, invitation];
    this.notify();
  }

  removeInvitation(fromPuuid: string): void {
    this.dropInvitations((i) => i.fromPuuid === fromPuuid);
  }

  /** Room fermee, ou deja rejointe. */
  removeRoom(roomCode: string): void {
    this.dropInvitations((i) => i.roomCode === roomCode);
  }

  private dropInvitations(isGone: (i: Invitation) => boolean): void {
    if (!this.invitations.some(isGone)) return;
    this.invitations = this.invitations.filter((i) => !isGone(i));
    this.notify();
  }

  // --- Invitations envoyees ---

  addSent(friend: OnlineFriend, roomCode: string): void {
    this.sent = [
      ...this.sent.filter((i) => i.puuid !== friend.puuid),
      {
        puuid: friend.puuid,
        name: friend.summonerName,
        roomCode,
        status: "pending",
        cooling: true,
      },
    ];
    this.notify();

    clearTimeout(this.cooldowns.get(friend.puuid));
    this.cooldowns.set(
      friend.puuid,
      setTimeout(() => this.endCooldown(friend.puuid), COOLDOWN_MS)
    );
  }

  private endCooldown(puuid: string): void {
    // Toujours rien du serveur : l'invitation s'est perdue.
    const lost = this.sent.some(
      (i) => i.puuid === puuid && i.status === "pending"
    );
    if (lost) this.failSent("not_identified", puuid);
    else this.updateSent(puuid, { cooling: false });
  }

  updateSent(puuid: string, change: Partial<SentInvite>): void {
    this.sent = this.sent.map((i) =>
      i.puuid === puuid ? { ...i, ...change } : i
    );
    this.notify();
  }

  /** Sans `puuid`, c'est le serveur qui refuse : il repond dans l'ordre des envois. */
  failSent(error: InviteFailureReason, puuid?: string): void {
    const refused = this.sent.find(
      (i) => i.status === "pending" && (!puuid || i.puuid === puuid)
    );
    if (refused)
      this.updateSent(refused.puuid, {
        status: "failed",
        error,
        cooling: false,
      });
  }

  /** Amis arrives dans la room : leur invitation a eu sa reponse. */
  forgetSent(names: string[]): void {
    const waiting = this.sent.filter((i) => !names.includes(i.name));
    if (waiting.length === this.sent.length) return;
    this.sent = waiting;
    this.notify();
  }
}

// Singleton instance
export const invitationStore = new InvitationStore();
