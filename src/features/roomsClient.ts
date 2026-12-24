// src/features/roomsClient.ts
import { io, Socket } from "socket.io-client";
import type {
  AppError,
  Selection,
  Toast,
  IdentityConfirmedPayload,
  FriendOnlinePayload,
  FriendOfflinePayload,
  RoomInviteReceivedPayload,
  InviteSentPayload,
  InviteFailedPayload,
  InviteDeclinedPayload,
  RoomInviteClosedPayload,
  InviteFailureReason,
} from "./types";
import { errorText } from "./utils/errorMessages";
import { redactPuuid, redactName } from "./utils/redact";
import { trackRoomCreate, trackRoomJoin, trackGroupReroll } from "./analytics/tracker";
import { presenceStore } from "./presence/presenceStore";

const ROOMS_SERVER_URL = import.meta.env.VITE_ROOMS_SERVER_URL;
const log = window.log;

// Socket.io Event Versioning
const CLIENT_VERSION = 4;

if (!ROOMS_SERVER_URL) {
  log.warn("[roomsClient] No ROOMS_SERVER_URL configured, requests will fail.");
}

export type ColorSynergy = {
  type: "sameColor";
  color: string;
  members: string[];
  coverage: number;
  combinationCount: number;
};

// Story 6.2: Skin line synergy type
export type SkinLineSynergy = {
  type: "skinLine";
  skinLineId: number;
  skinLineName: string;
  members: string[];
  coverage: number;
  combinationCount: number;
};

// Story 6.2: Skin line synergy type

export type GroupComboPick = {
  memberId: string;
  skinId: number;
  chromaId: number;
};

export type GroupComboPayload = {
  version?: number; // v2+ includes version
  type: "sameColor" | "skinLine";
  color?: string;
  skinLineId?: number;
  skinLineName?: string;
  picks: GroupComboPick[];
  sourceMemberId?: string;
};

export type RoomMember = {
  id: string;
  name: string;
  championId: number;
  championAlias: string;
  skinId: number;
  chromaId: number;
  isReady?: boolean;
  /**
   * Owned skin/chroma options the member submitted for their currently locked
   * champion. The server broadcasts these to every room peer (only `token` is
   * stripped from the public payload), so the renderer can derive contextual
   * synergy counts (e.g. "2/5 own this chroma within the active skin line")
   * without needing extra wire-format fields.
   */
  options?: GroupSkinOption[];
  /** v3+: this member has held their skin for the current match. */
  lockedSkin?: boolean;
  /** v4+ : connexion perdue, le joueur peut encore revenir. */
  away?: boolean;
};

/** Raison d'un `room-closed` -> code d'erreur montre au joueur. */
const ROOM_CLOSED_CODES: Record<string, string> = {
  kicked: "KICKED",
  "server-restart": "SERVER_RESTARTED",
};

export type RoomState = {
  version?: number; // v2+ includes version
  id: string;
  code: string;
  ownerId: string;
  members: RoomMember[];
  synergy?: {
    colors: ColorSynergy[];
    skinLines: SkinLineSynergy[]; // Story 6.2
  };
  /** Theme applique a l'equipe, jusqu'au prochain changement de champion. */
  activeSynergy?: {
    type: "sameColor" | "skinLine";
    color?: string;
    skinLineId?: number;
    skinLineName?: string;
  };
};

/** Toutes les combinaisons skin/chroma possedees sur le champion lock. */
export type GroupSkinOption = {
  skinId: number;
  chromaId: number; // 0 = sans chroma
  auraColor: string | null; // EXACTEMENT la couleur utilisee pour l'aura côte front
  skinLineId?: number; // Story 6.1: skin line ID for synergy matching
  skinLineName?: string; // Story 6.1: skin line name for display
};

export type OwnedOptionsPayload = {
  championId: number;
  championAlias: string;
  options: GroupSkinOption[];
};

type InviteCallbacks = {
  onInviteSent?: (targetPuuid: string) => void;
  /** `targetPuuid` : seulement si rien n'est parti ; le serveur, lui, ne le dit pas. */
  onInviteFailed?: (reason: InviteFailureReason, targetPuuid?: string) => void;
  onInviteReceived?: (fromPuuid: string, fromName: string, roomCode: string) => void;
  onInviteDeclined?: (targetPuuid: string) => void;
  onInviteClosed?: (roomCode: string) => void;
};

class RoomsClient {
  private socket: Socket | null = null;
  private roomId: string | null = null;
  private memberId: string | null = null;
  // Secret token delivered by the server at create/join time.
  // Required on every socket action to prove membership (prevents room code
  // leaks from enabling impersonation).
  private memberToken: string | null = null;

  /**
   * Dernier etat du joueur, par evenement. Renvoye apres chaque `join-room` :
   * ce qui part avant la connexion, ou pendant une coupure, n'arrive jamais.
   */
  private playerState = new Map<string, object>();

  private room: RoomState | null = null;
  private listeners = new Set<(room: RoomState | null) => void>();
  private errorListeners = new Set<(error: AppError) => void>();
  private toastCallback?: (toast: Toast) => void;

  private comboListeners = new Set<(payload: GroupComboPayload) => void>();
  // Normalized suggestion payload (handles both v1 senderName and v2 memberName)
  private suggestionListeners = new Set<(payload: { memberId: string; senderName: string; skinId: number; chromaId: number }) => void>();

  // --- Identity/Presence System (Story 4.3, 4.8) ---
  private identitySocket: Socket | null = null;
  private identifiedPuuid: string | null = null;
  // Stored LCU identity for re-identification on reconnect (Story 4.8)
  private storedIdentity: {
    puuid: string;
    summonerName: string;
    friends: string[];
  } | null = null;
  private identityCallbacks: {
    onIdentityConfirmed?: (onlineFriends: string[]) => void;
    onFriendOnline?: (puuid: string, summonerName: string) => void;
    onFriendOffline?: (puuid: string) => void;
  } = {};

  // --- Room Invitation System (Story 4.5) ---
  private inviteCallbacks: InviteCallbacks = {};

  // ---- helpers de state global ----
  private emitRoom(room: RoomState | null) {
    this.room = room;
    for (const l of this.listeners) l(room);
  }

  private toastError(error: AppError, duration?: number) {
    this.toastCallback?.({ type: "error", message: errorText(error), duration });
  }

  private clearRoom() {
    this.socket?.disconnect();
    this.socket = null;
    this.roomId = null;
    this.memberId = null;
    this.memberToken = null;
    this.playerState.clear();
    this.emitRoom(null);
  }

  /**
   * Le serveur nous a sortis de la room. La page Premade l'ecrit chez elle ;
   * si elle n'est pas ouverte, un toast. Jamais les deux.
   */
  private endRoom(code: string) {
    this.clearRoom();
    const error: AppError = { code, message: "Room closed" };
    if (this.errorListeners.size === 0) this.toastError(error, 10_000);
    for (const l of this.errorListeners) l(error);
  }

  subscribe(listener: (room: RoomState | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.room); // etat actuel immediat
    return () => {
      this.listeners.delete(listener);
    };
  }

  onError(listener: (error: AppError) => void): () => void {
    this.errorListeners.add(listener);
    return () => {
      this.errorListeners.delete(listener);
    };
  }

  setToastCallback(callback: (toast: Toast) => void) {
    this.toastCallback = callback;
  }

  getCurrentRoom() {
    return this.room;
  }

  getMemberId() {
    return this.memberId;
  }

  isJoined() {
    return !!this.roomId && !!this.memberId;
  }

  onGroupCombo(listener: (payload: GroupComboPayload) => void): () => void {
    this.comboListeners.add(listener);
    return () => {
      this.comboListeners.delete(listener);
    };
  }

  onColorSuggestionReceived(listener: (payload: { memberId: string; senderName: string; skinId: number; chromaId: number }) => void): () => void {
    this.suggestionListeners.add(listener);
    return () => {
      this.suggestionListeners.delete(listener);
    };
  }

  // ---- REST : create / join ----
  // Un echec leve une AppError : c'est a l'appelant de l'afficher.
  async createRoom(name: string): Promise<{ room: RoomState }> {
    const room = await this.enterRoom("/rooms", { name });
    trackRoomCreate();
    return { room };
  }

  async joinRoom(code: string, name: string): Promise<{ room: RoomState }> {
    const room = await this.enterRoom("/rooms/join", { code, name });
    trackRoomJoin(room.members.length);
    return { room };
  }

  private async enterRoom(path: string, body: object): Promise<RoomState> {
    const res = await fetch(`${ROOMS_SERVER_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch((err) => {
      log.error("[roomsClient] Rooms server unreachable", err);
      const error: AppError = {
        code: "SERVER_UNREACHABLE",
        message: "Rooms server unreachable",
      };
      throw error;
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const error: AppError = {
        // Un serveur plus ancien n'envoie pas de code : on montre sa phrase.
        code: data?.code || (data?.error ? "REFUSED" : "INTERNAL_ERROR"),
        message: data?.error || "Request failed",
      };
      log.error("[roomsClient] Room request refused", { path, status: res.status, msg: error.message });
      throw error;
    }

    // Rejoindre d'abord, quitter ensuite : un refus laisse le joueur ou il est.
    // Nouveau socket obligatoire : en se fermant, l'ancienne room deconnecte
    // ceux qui y sont encore. `playerState` reste, la nouvelle room l'attend.
    if (this.isJoined()) {
      this.send("leave-room", {});
      this.socket?.disconnect();
      this.socket = null;
    }

    this.roomId = data.roomId;
    this.memberId = data.memberId;
    this.memberToken = data.memberToken ?? null;
    const room = data.room as RoomState;
    this.emitRoom(room);
    log.info("[roomsClient] Entered room", {
      path,
      roomId: this.roomId,
      memberId: this.memberId,
    });
    return room;
  }

  // ---- WebSocket ----
  connect() {
    if (!this.roomId || !this.memberId || !this.memberToken) {
      throw new Error("No roomId/memberId/memberToken set");
    }
    if (this.socket) return;

    this.socket = io(ROOMS_SERVER_URL, {
      autoConnect: true,
      query: {
        clientVersion: String(CLIENT_VERSION),
      },
    });

    this.socket.on("connect", () => {
      log.info("[roomsClient] Socket.io connected", {
        socketId: this.socket?.id,
        roomId: this.roomId,
      });
      this.socket?.emit("join-room", {
        roomId: this.roomId,
        memberId: this.memberId,
        memberToken: this.memberToken,
      });
      this.playerState.forEach((data, event) => this.send(event, data));
    });

    // Rien a afficher ici : l'etat du serveur suit le socket d'identite, qui
    // tombe et revient en meme temps (cf. presenceStore).
    this.socket.on("disconnect", (reason) => {
      log.warn("[roomsClient] Socket.io disconnected", { reason });
    });

    this.socket.on("connect_error", (error) => {
      log.error("[roomsClient] Socket.io connection error", error);
    });

    this.socket.on("error", (error: { code: string; message: string }) => {
      log.error("[roomsClient] Received server error", error);
      // Au retour d'une coupure, la room ou notre place peuvent avoir disparu.
      if (error.code === "ROOM_NOT_FOUND") this.endRoom("ROOM_CLOSED");
      else if (error.code === "MEMBER_NOT_FOUND") this.endRoom(error.code);
      else this.toastError(error);
    });

    this.socket.on("room-state", (room: RoomState) => {
      this.emitRoom(room);
    });

    this.socket.on("group-apply-combo", (payload: GroupComboPayload) => {
      log.info("[roomsClient] Received group combo", payload);
      trackGroupReroll(payload.type, this.room?.members.length ?? 0);
      for (const l of this.comboListeners) l(payload);
    });

    this.socket.on("color-suggestion-received", (rawPayload: { version?: number; memberId: string; senderName?: string; memberName?: string; skinId: number; chromaId: number }) => {
      // Normalize payload: v2 uses memberName, v1 uses senderName
      const payload = {
        memberId: rawPayload.memberId,
        senderName: rawPayload.memberName ?? rawPayload.senderName ?? "Unknown",
        skinId: rawPayload.skinId,
        chromaId: rawPayload.chromaId,
      };
      log.info("[roomsClient] Received color suggestion", { ...payload, version: rawPayload.version });
      for (const l of this.suggestionListeners) l(payload);
    });

    this.socket.on("room-closed", (payload: { reason?: string }) => {
      log.warn("[roomsClient] room closed", payload);
      this.endRoom(ROOM_CLOSED_CODES[payload?.reason ?? ""] ?? "ROOM_CLOSED");
    });
  }

  leaveRoom() {
    this.send("leave-room", {});
    this.clearRoom();
    log.info("[roomsClient] Left room", { reason: "manual" });
  }

  private send(event: string, data: object) {
    try {
      if (!this.socket?.connected || !this.roomId || !this.memberId || !this.memberToken) return;
      this.socket.emit(event, {
        roomId: this.roomId,
        memberId: this.memberId,
        memberToken: this.memberToken,
        ...data,
      });
    } catch (err) {
      log.error(`[roomsClient] Error sending ${event}`, err);
    }
  }

  private sendPlayerState(event: string, data: object) {
    if (!this.isJoined()) return;
    this.playerState.set(event, data);
    this.send(event, data);
  }

  sendSelection(selection: Selection) {
    this.sendPlayerState("update-selection", {
      // LoL donne un id negatif a un champion encore cache, que le serveur refuse.
      championId: Math.max(0, selection.championId),
      championAlias: selection.championAlias,
      skinId: selection.skinId,
      chromaId: selection.chromaId,
    });
  }

  /**
   * Envoi de TOUTES les options skin/chroma pour le champion lock. Pas garde
   * pour les reconnexions : le champion a pu changer entre-temps.
   * `OwnedOptionsConnector` renvoie sa reponse si la room l'attend encore.
   */
  sendOwnedOptions(payload: OwnedOptionsPayload) {
    this.send("owned-options", payload);
  }

  applySkinLineSynergy(skinLineId: number) {
    try {
      if (!this.socket || !this.roomId || !this.memberId || !this.memberToken) return;
      this.socket.emit("apply-skin-line-synergy", {
        roomId: this.roomId,
        memberId: this.memberId,
        memberToken: this.memberToken,
        skinLineId,
      });
    } catch (err) {
      log.error('[roomsClient] Error applying skin line synergy', err);
    }
  }

  /** Broadcast the current match-lock state to the room. */
  setSkinLock(locked: boolean) {
    this.sendPlayerState("set-skin-lock", { locked });
  }

  /**
   * Owner-only: ask the server to remove another member from the room. The
   * server validates auth and ownership; on success it emits `room-closed`
   * with `reason: "kicked"` to the target's socket and a fresh `room-state`
   * to everyone else.
   */
  kickMember(targetMemberId: string) {
    try {
      if (!this.socket || !this.roomId || !this.memberId || !this.memberToken) return;
      this.socket.emit("kick-member", {
        roomId: this.roomId,
        memberId: this.memberId,
        memberToken: this.memberToken,
        targetMemberId,
      });
    } catch (err) {
      log.error('[roomsClient] Error kicking member', err);
    }
  }

  /** Sans `payload`, le serveur choisit un des themes les plus partages. */
  requestGroupReroll(payload?: { type: "sameColor"; color: string; skinLineId?: number; sourceMemberId?: string }) {
    try {
      if (!this.socket || !this.roomId || !this.memberId || !this.memberToken) return;
      this.socket.emit("request-group-reroll", {
        roomId: this.roomId,
        memberId: this.memberId,
        memberToken: this.memberToken,
        ...payload,
      });
    } catch (err) {
      log.error('[roomsClient] Error requesting group reroll', err);
    }
  }

  /** Chef seulement. `sourceMemberId` : le joueur qui l'a suggere, pour le prevenir. */
  applyTheme(
    { color, skinLineId }: { color?: string; skinLineId?: number },
    sourceMemberId?: string
  ) {
    if (color) {
      this.requestGroupReroll({ type: "sameColor", color, sourceMemberId });
    } else if (skinLineId) {
      this.applySkinLineSynergy(skinLineId);
    }
  }

  /**
   * Suggests a color to the room owner.
   * Returns a promise that resolves on success or rejects on failure.
   */
  async suggestColor(skinId: number, chromaId: number): Promise<{ success: boolean; error?: string }> {
    // Validate preconditions
    if (!this.socket) {
      log.warn('[roomsClient] suggestColor failed: socket not connected');
      return { success: false, error: 'Socket not connected' };
    }
    if (!this.roomId) {
      log.warn('[roomsClient] suggestColor failed: not in a room');
      return { success: false, error: 'Not in a room' };
    }
    if (!this.memberId) {
      log.warn('[roomsClient] suggestColor failed: no member ID');
      return { success: false, error: 'No member ID' };
    }
    if (!this.memberToken) {
      log.warn('[roomsClient] suggestColor failed: no member token');
      return { success: false, error: 'No member token' };
    }
    if (!this.socket.connected) {
      log.warn('[roomsClient] suggestColor failed: socket disconnected');
      return { success: false, error: 'Socket disconnected' };
    }

    log.info('[roomsClient] Sending color suggestion', { roomId: this.roomId, memberId: this.memberId, skinId, chromaId });

    return new Promise((resolve) => {
      const timeout = setTimeout(() => {
        log.warn('[roomsClient] suggestColor timeout - no acknowledgment received');
        resolve({ success: false, error: 'Request timed out' });
      }, 5000);

      this.socket!.emit(
        "suggest-color",
        {
          roomId: this.roomId,
          memberId: this.memberId,
          memberToken: this.memberToken,
          skinId,
          chromaId,
        },
        (response: { success: boolean; error?: string }) => {
          clearTimeout(timeout);
          if (response?.success) {
            log.info('[roomsClient] Color suggestion acknowledged by server');
            resolve({ success: true });
          } else {
            log.warn('[roomsClient] Color suggestion failed', response?.error);
            resolve({ success: false, error: response?.error || 'Unknown error' });
          }
        }
      );
    });
  }

  // --- Identity/Presence Methods (Story 4.3) ---

  /**
   * Set callbacks for identity-related events
   */
  setIdentityCallbacks(callbacks: {
    onIdentityConfirmed?: (onlineFriends: string[]) => void;
    onFriendOnline?: (puuid: string, summonerName: string) => void;
    onFriendOffline?: (puuid: string) => void;
  }) {
    this.identityCallbacks = callbacks;
  }

  /**
   * Connect to the server for identity/presence (independent of rooms)
   * Handles automatic reconnection and re-identification (Story 4.8)
   */
  connectIdentity() {
    if (this.identitySocket) return;

    this.identitySocket = io(ROOMS_SERVER_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      query: {
        clientVersion: String(CLIENT_VERSION),
      },
    });

    // Handler for EVERY connection (including reconnections)
    this.identitySocket.on("connect", () => {
      log.info("[roomsClient] Identity socket connected", {
        socketId: this.identitySocket?.id,
      });
      presenceStore.setConnectionStatus("connected");

      // Re-identify on reconnection if we have stored identity (Story 4.8)
      if (this.storedIdentity) {
        log.info("[roomsClient] Re-identifying after reconnection");
        this.identitySocket?.emit("identify", this.storedIdentity);
        this.identifiedPuuid = this.storedIdentity.puuid;
      }
    });

    this.identitySocket.on("disconnect", (reason) => {
      log.warn("[roomsClient] Identity socket disconnected", { reason });
      this.identifiedPuuid = null;
      presenceStore.setConnectionStatus("disconnected");
    });

    this.identitySocket.on("connect_error", (error) => {
      log.error("[roomsClient] Identity socket connection error", error);
      presenceStore.setConnectionStatus("connecting");
    });

    // Identity event listeners
    this.identitySocket.on("identity-confirmed", (payload: IdentityConfirmedPayload) => {
      log.info("[roomsClient] Identity confirmed", { onlineFriends: payload.onlineFriends.length });
      this.identityCallbacks.onIdentityConfirmed?.(payload.onlineFriends);
    });

    this.identitySocket.on("friend-online", (payload: FriendOnlinePayload) => {
      log.info("[roomsClient] Friend came online", { puuid: redactPuuid(payload.puuid), name: redactName(payload.summonerName) });
      this.identityCallbacks.onFriendOnline?.(payload.puuid, payload.summonerName);
    });

    this.identitySocket.on("friend-offline", (payload: FriendOfflinePayload) => {
      log.info("[roomsClient] Friend went offline", { puuid: redactPuuid(payload.puuid) });
      this.identityCallbacks.onFriendOffline?.(payload.puuid);
    });

    // Invite event listeners (Story 4.5)
    this.identitySocket.on("invite-sent", (payload: InviteSentPayload) => {
      log.info("[roomsClient] Invite sent successfully", { targetPuuid: redactPuuid(payload.targetPuuid) });
      this.inviteCallbacks.onInviteSent?.(payload.targetPuuid);
    });

    this.identitySocket.on("invite-failed", (payload: InviteFailedPayload) => {
      log.warn("[roomsClient] Invite failed", { reason: payload.reason });
      this.inviteCallbacks.onInviteFailed?.(payload.reason);
    });

    this.identitySocket.on("room-invite-received", (payload: RoomInviteReceivedPayload) => {
      log.info("[roomsClient] Received room invite", {
        fromPuuid: redactPuuid(payload.fromPuuid),
        fromName: redactName(payload.fromName),
        roomCode: payload.roomCode,
      });
      this.inviteCallbacks.onInviteReceived?.(payload.fromPuuid, payload.fromName, payload.roomCode);
    });

    this.identitySocket.on("invite-declined", (payload: InviteDeclinedPayload) => {
      log.info("[roomsClient] Invite declined", { targetPuuid: redactPuuid(payload.targetPuuid) });
      this.inviteCallbacks.onInviteDeclined?.(payload.targetPuuid);
    });

    this.identitySocket.on("room-invite-closed", (payload: RoomInviteClosedPayload) => {
      log.info("[roomsClient] Invited room closed", { roomCode: payload.roomCode });
      this.inviteCallbacks.onInviteClosed?.(payload.roomCode);
    });
  }

  /**
   * Identify the current user to the server
   * Stores identity for automatic re-identification on reconnection (Story 4.8)
   */
  identify(puuid: string, summonerName: string, friends: string[]) {
    // Store identity for reconnection (Story 4.8)
    this.storedIdentity = { puuid, summonerName, friends };

    if (!this.identitySocket) {
      this.connectIdentity();
    }

    // Wait for connection if not yet connected
    if (!this.identitySocket?.connected) {
      this.identitySocket?.once("connect", () => {
        this.identitySocket?.emit("identify", { puuid, summonerName, friends });
        this.identifiedPuuid = puuid;
        log.info("[roomsClient] Sent identify after connection", { puuid: redactPuuid(puuid), friendsCount: friends.length });
      });
    } else {
      this.identitySocket.emit("identify", { puuid, summonerName, friends });
      this.identifiedPuuid = puuid;
      log.info("[roomsClient] Sent identify", { puuid: redactPuuid(puuid), friendsCount: friends.length });
    }
  }

  /**
   * Disconnect the identity socket
   */
  disconnectIdentity() {
    if (this.identitySocket) {
      this.identitySocket.disconnect();
      this.identitySocket = null;
      this.identifiedPuuid = null;
      this.storedIdentity = null;
      presenceStore.setConnectionStatus("disconnected");
      log.info("[roomsClient] Identity socket disconnected");
    }
  }

  /**
   * Check if user is identified
   */
  isIdentified() {
    return !!this.identifiedPuuid && this.identitySocket?.connected;
  }

  /**
   * Get the current identified PUUID
   */
  getIdentifiedPuuid() {
    return this.identifiedPuuid;
  }

  // --- Room Invitation Methods (Story 4.5) ---

  /**
   * Set callbacks for invitation events
   */
  setInviteCallbacks(callbacks: InviteCallbacks) {
    this.inviteCallbacks = callbacks;
  }

  /**
   * Send a room invitation to a friend
   */
  sendRoomInvite(targetPuuid: string, roomCode: string) {
    if (!this.identitySocket?.connected) {
      log.warn("[roomsClient] Cannot send invite: identity socket not connected");
      this.inviteCallbacks.onInviteFailed?.("not_identified", targetPuuid);
      return;
    }

    log.info("[roomsClient] Sending room invite", { targetPuuid: redactPuuid(targetPuuid), roomCode });
    this.identitySocket.emit("send-room-invite", { targetPuuid, roomCode });
  }

  /** Dit a l'ami que c'est non, au lieu de le laisser attendre. */
  declineRoomInvite(fromPuuid: string) {
    this.identitySocket?.emit("decline-room-invite", { fromPuuid });
  }
}

export const roomsClient = new RoomsClient();
