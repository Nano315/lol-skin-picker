// src/components/social/OnlineFriendsList.tsx
import type { OnlineFriend } from "@/features/types";
import { FriendCard } from "./FriendCard";
import { Loader2 } from "lucide-react";

interface OnlineFriendsListProps {
  friends: OnlineFriend[];
  /** Current room code — enables direct invites when set. */
  currentRoomCode?: string;
  /** Names (summonerName) of members already in the current room. Used to
   *  disable the invite action and show "In room" on matching friend cards. */
  roomMemberNames?: string[];
  /** If provided, each FriendCard can trigger an auto-create-and-invite flow
   *  when there is no current room yet. */
  ensureRoom?: () => Promise<string | null>;
  /** Whether the LCU client is connected (Story 4.9) */
  isLcuConnected?: boolean;
}

/** Amis qui ont l'app ouverte. Le cadre (carte ou modale) vient de la page. */
export function OnlineFriendsList({
  friends,
  currentRoomCode,
  roomMemberNames,
  ensureRoom,
  isLcuConnected = true,
}: OnlineFriendsListProps) {
  const membersSet = new Set(roomMemberNames ?? []);

  // Show waiting message when LCU is not connected (Story 4.9 AC5)
  if (!isLcuConnected) {
    return (
      <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-6 text-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted" aria-hidden />
        <p className="m-0 text-sm font-medium text-white/70">
          Waiting for League of Legends...
        </p>
        <p className="m-0 text-xs text-white/60">
          Open League to see your online friends.
        </p>
      </div>
    );
  }

  if (friends.length === 0) {
    return (
      <p className="m-0 px-4 py-6 text-center text-sm text-white/70">
        None of your friends have Skin Picker open. Send them an invite.
      </p>
    );
  }

  return (
    <ul className="m-0 flex max-h-80 list-none flex-col gap-2.5 overflow-y-auto p-0 [&::-webkit-scrollbar-thumb]:rounded-[3px] [&::-webkit-scrollbar-thumb]:bg-white/20 [&::-webkit-scrollbar-track]:rounded-[3px] [&::-webkit-scrollbar-track]:bg-white/5 [&::-webkit-scrollbar]:w-1.5">
      {friends.map((friend) => (
        <li key={friend.puuid}>
          <FriendCard
            friend={friend}
            roomCode={currentRoomCode}
            ensureRoom={ensureRoom}
            isAlreadyInRoom={membersSet.has(friend.summonerName)}
          />
        </li>
      ))}
    </ul>
  );
}
