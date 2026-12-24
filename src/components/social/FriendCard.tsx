// src/components/social/FriendCard.tsx
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Loader2, UserCheck, UserPlus, X } from "lucide-react";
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
  const isDisabled = isBusy || isCooling;

  const [buttonLabel, ButtonIcon] = isPending
    ? (["Sending", Loader2] as const)
    : isSent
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
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.03]",
        "px-4 py-3 transition-colors duration-200",
        "hover:border-white/10 hover:bg-white/[0.06]"
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          className="inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(34,197,94,0.5)] animate-pulse-slow"
          aria-label="Online"
        />
        <div className="min-w-0">
          <p className="m-0 truncate text-sm font-medium text-white/90">
            {friend.summonerName}
          </p>
          {/* Toujours la : un lecteur d'ecran annonce la reponse a son arrivee. */}
          <p role="status" className="m-0 text-xs text-white/70">
            {!isAlreadyInRoom && invite && inviteAnswer(invite)}
          </p>
        </div>
      </div>

      {isAlreadyInRoom ? (
        <span
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/[0.08] px-3 py-1.5 text-xs font-semibold text-emerald-200"
          title={`${friend.summonerName} is already in the room`}
        >
          <UserCheck className="h-3 w-3" aria-hidden />
          In room
        </span>
      ) : (
        <motion.button
          type="button"
          onClick={() => void handleInvite()}
          disabled={isDisabled}
          title={
            roomCode
              ? `Invite ${friend.summonerName} to your room`
              : `Create a room and invite ${friend.summonerName}`
          }
          whileHover={reduced || isDisabled ? undefined : { y: -1 }}
          whileTap={reduced || isDisabled ? undefined : { scale: 0.97 }}
          transition={{ type: "spring", stiffness: 400, damping: 24 }}
          className={cn(
            "inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold",
            "transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
            "disabled:cursor-not-allowed",
            isSent
              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
              : isDisabled
                ? "border-white/15 bg-white/[0.08] text-white/80"
                : isFailed
                  ? "border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/20"
                  : "border-transparent bg-accent-cta text-white shadow-accent-glow ring-1 ring-white/20 hover:shadow-accent-glow-strong"
          )}
        >
          <ButtonIcon
            className={cn("h-3.5 w-3.5", isPending && "animate-spin")}
            aria-hidden
          />
          <span>{buttonLabel}</span>
        </motion.button>
      )}
    </motion.div>
  );
}
