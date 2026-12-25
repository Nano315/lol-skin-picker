/** Ou en est le skin du joueur (cf. `RollState` dans skins.service.ts). */
export type RollState =
  | "waiting"
  | "hidden"
  | "rolling"
  | "applied"
  | "nothing-to-roll"
  | "refused"
  | "paused"
  | "kept";

export type Selection = {
  championId: number;
  championAlias: string;
  championName: string;
  skinId: number;
  chromaId: number;
  locked: boolean;
  /** Les skins de ce champion sont connus : une liste vide veut dire "aucun". */
  skinsLoaded?: boolean;
  roll?: RollState;
  /** Le skin affiche a une autre variante, que le joueur n'a pas exclue. */
  canRerollChroma?: boolean;
  /** Skin que LoL vient de refuser, pour "Try again". 0 : aucun. */
  refusedSkinId?: number;
  autoRoll?: boolean;
};

// LCU Identity & Friends types
export type LcuFriend = {
  puuid: string;
  name: string;
  availability: string;
};

export type LcuIdentity = {
  puuid: string | null;
  summonerName: string | null;
  friends: LcuFriend[];
  isLoading: boolean;
  error: string | null;
};

// Socket Identity Handshake types (Story 4.3)
export type IdentifyPayload = {
  puuid: string;
  summonerName: string;
  friends: string[];
};

export type IdentityConfirmedPayload = {
  onlineFriends: string[];
};

export type FriendOnlinePayload = {
  puuid: string;
  summonerName: string;
};

export type FriendOfflinePayload = {
  puuid: string;
};

// Online friend with details (enriched from LcuFriend)
export type OnlineFriend = {
  puuid: string;
  summonerName: string;
  /** Il est dans le salon LoL du joueur, ami LoL ou non. */
  inLobby?: boolean;
};

// Payload for 'lobby-mates' event (S->C)
export type LobbyMatesPayload = {
  mates: OnlineFriend[];
};

// --- Room Invitation Types (Story 4.5) ---

// Payload for 'room-invite-received' event (S->C)
export type RoomInviteReceivedPayload = {
  fromPuuid: string;
  fromName: string;
  roomCode: string;
};

// Payload for 'invite-sent' event (S->C)
export type InviteSentPayload = {
  targetPuuid: string;
};

// Payload for 'invite-failed' event (S->C)
export type InviteFailedPayload = {
  reason: "not_identified" | "not_friend" | "rate_limited" | "friend_offline" | "already_in_room";
};

// Payload for 'invite-declined' event (S->C)
export type InviteDeclinedPayload = {
  targetPuuid: string;
};

// Payload for 'room-invite-closed' event (S->C) : la room n'existe plus
export type RoomInviteClosedPayload = {
  roomCode: string;
};

// Invite failure reasons for UI display
export type InviteFailureReason = InviteFailedPayload["reason"];

export type OwnedSkin = {
  id: number;
  name: string;
  chromas: { id: number; name: string }[];
  championId: number;
};

export type ConnectionStatus = "unknown" | "connected" | "disconnected";

// AppError structure based on backend and network errors
export type AppError = {
  code: string; // e.g., ROOM_NOT_FOUND, SERVER_UNREACHABLE
  message: string;
  context?: unknown;
};

// Toast message structure
export type Toast = {
  type: "info" | "success" | "error" | "warning";
  message: string;
  duration?: number;
};

// Group history - mirrors backend type (for reference)
export type ChromaCombination = {
  color: string;
  members: Array<{ memberId: string; skinId: number; chromaId: number }>;
  timestamp: number;
};

// Story 6.2: Skin line synergy (mirrors backend)
export type SkinLineSynergy = {
  type: "skinLine";
  skinLineId: number;
  skinLineName: string;
  members: string[];
  coverage: number;
  combinationCount: number;
};

// Story 6.2: Sync mode (mirrors backend)
export type SyncMode = "chromas" | "skins" | "both";
