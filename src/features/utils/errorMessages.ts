import type { AppError } from "../types";

/** Chaque texte dit ce qui se passe, puis quoi faire. */
const errorMessages: Record<string, string> = {
  // Creer ou rejoindre une room
  ROOM_NOT_FOUND: "No room with this code. Check it with your friend.",
  ROOM_FULL: "This room is full (5 players).",
  BANNED: "You can't come back to this room.",
  SERVER_FULL: "Too many rooms are open right now. Try again in a few minutes.",
  SERVER_UNREACHABLE:
    "The rooms server isn't answering. Try again in a moment. Solo still works.",
  // Fin de la room
  KICKED: "The room owner removed you.",
  SERVER_RESTARTED: "The rooms server restarted. Create a new room.",
  ROOM_CLOSED: "This room is closed. Create a new one.",
  MEMBER_NOT_FOUND: "You're no longer in this room. Join again with its code.",
  // Action refusee
  UNAUTHORIZED: "Only the room owner can do this.",
  RATE_LIMITED: "Too many tries. Wait a minute, then try again.",
  INVALID_PAYLOAD: "That didn't work. Try again.",
  INTERNAL_ERROR: "The rooms server had a problem. Try again.",
};

export function errorText(error: AppError): string {
  return errorMessages[error.code] ?? error.message;
}

export const inviteErrorMessages: Record<string, string> = {
  not_identified: "The rooms server isn't answering. Try again in a moment.",
  not_friend: "Not on your League friends list.",
  rate_limited: "Wait a few seconds, then try again.",
  friend_offline: "Skin Picker isn't open on their side.",
  already_in_room: "Already in your room.",
};
