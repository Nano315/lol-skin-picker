// src/components/social/FriendCard.tsx
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, UserCheck, UserPlus, X } from "lucide-react";
import { Button, Chip } from "@/components/ui";
import type { OnlineFriend } from "@/features/types";
import { sendInvite, useSentInvites } from "@/features/hooks/useInvitations";
import { inviteAnswer } from "@/features/invitations/invitationStore";
import { cn } from "@/lib/utils";

interface FriendCardProps {
  friend: OnlineFriend;
  /** Active room code. When set, clicking invite sends directly. */
  roomCode?: string;
  /** If provided, the card can invite even without a current room — clicking
   *  will call this to auto-create the room, then send the invite. Returns
   *  the fresh room code or null on failure. */
  ensureRoom?: () => Promise<string | null>;
  /** True when this friend is already a member of the current room —
   *  hides the invite action and shows a disabled "In room" chip instead. */
  isAlreadyInRoom?: boolean;
}

export function FriendCard({
  friend,
  roomCode,
  ensureRoom,
  isAlreadyInRoom = false,
}: FriendCardProps) {
  const reduced = useReducedMotion();
  const invite = useSentInvites(roomCode).find((i) => i.puuid === friend.puuid);
  // Covers the (potentially slow) ensureRoom await, before the invite exists.
  const [isBusy, setIsBusy] = useState(false);

  const handleInvite = async () => {
    setIsBusy(true);
    try {
      const code = roomCode ?? (await ensureRoom?.());
      if (code) sendInvite(friend, code);
    } finally {
      setIsBusy(false);
    }
  };

  // Le serveur refuserait une nouvelle invitation : le bouton attend avec lui.
  const isCooling = invite?.cooling ?? false;
  const isPending = isBusy || (isCooling && invite?.status === "pending");
  const isSent = isCooling && invite?.status === "sent";
  const isFailed = invite?.status === "failed";

  const [buttonLabel, ButtonIcon] = isSent
    ? (["Sent", Check] as const)
    : isFailed
      ? (["Retry", X] as const)
      : ([invite ? "Invite again" : "Invite", UserPlus] as const);

  return (
    <motion.div
      layout
      initial={reduced ? false : { opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          role="img"
          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-success"
          aria-label="Online"
        />
        <div className="min-w-0">
          <p className="m-0 truncate text-sm font-medium text-white">
            {friend.summonerName}
          </p>
          {/* Toujours la : un lecteur d'ecran annonce la reponse a son arrivee. */}
          <p role="status" className="m-0 text-xs text-muted">
            {!isAlreadyInRoom &&
              ((invite && inviteAnswer(invite)) ||
                (friend.inLobby && "In your League lobby"))}
          </p>
        </div>
      </div>

      {isAlreadyInRoom ? (
        <Chip
          tone="success"
          className="shrink-0"
          title={`${friend.summonerName} is already in the room`}
        >
          <UserCheck className="h-3 w-3" aria-hidden />
          In room
        </Chip>
      ) : (
        <Button
          size="sm"
          variant={isSent || isFailed ? "secondary" : "primary"}
          onClick={() => void handleInvite()}
          loading={isPending}
          disabled={isCooling}
          title={
            roomCode
              ? `Invite ${friend.summonerName} to your room`
              : `Create a room and invite ${friend.summonerName}`
          }
          className={cn(
            "shrink-0",
            isSent &&
              "border-success/40 bg-success/10 text-success disabled:opacity-100",
            isFailed && "border-danger/40 bg-danger/10 text-danger"
          )}
          icon={<ButtonIcon className="h-4 w-4" aria-hidden />}
        >
          {isPending ? "Sending" : buttonLabel}
        </Button>
      )}
    </motion.div>
  );
}
