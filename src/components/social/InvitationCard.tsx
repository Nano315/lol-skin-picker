// src/components/social/InvitationCard.tsx
import { useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import { Gamepad2 } from "lucide-react";
import { Button } from "@/components/ui";
import { useConnection } from "@/features/hooks/useConnection";
import { useSummonerName } from "@/features/hooks/useSummonerName";
import { useToast } from "@/features/hooks/useToast";
import {
  invitationStore,
  type Invitation,
} from "@/features/invitations/invitationStore";
import { roomsClient } from "@/features/roomsClient";
import type { AppError } from "@/features/types";
import { displayName } from "@/features/utils/displayText";
import { errorText } from "@/features/utils/errorMessages";
import { cn } from "@/lib/utils";

/**
 * Invitation recue. Ne bloque rien : le joueur repond quand il veut, tant que
 * la room existe.
 */
export function InvitationCard({
  invitation,
  className,
}: {
  invitation: Invitation;
  className?: string;
}) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { status } = useConnection();
  const summonerName = useSummonerName(status);
  const inRoom = useSyncExternalStore(
    (onChange) => roomsClient.subscribe(onChange),
    () => roomsClient.isJoined()
  );
  const [joining, setJoining] = useState(false);
  const name = displayName(invitation.fromName);

  const join = async () => {
    setJoining(true);
    try {
      await roomsClient.joinRoom(invitation.roomCode, summonerName);
      roomsClient.connect();
      navigate("/premade");
      showToast({
        type: "success",
        message: `You joined ${name}'s room`,
        duration: 3000,
      });
    } catch (e) {
      const error = e as AppError;
      // Room fermee depuis l'invitation : le joueur n'a tape aucun code.
      const code = error.code === "ROOM_NOT_FOUND" ? "ROOM_CLOSED" : error.code;
      showToast({ type: "error", message: errorText({ ...error, code }) });
      // Une room pleine ou un serveur muet peuvent changer : on la garde.
      if (code === "ROOM_CLOSED" || code === "BANNED")
        invitationStore.removeInvitation(invitation.fromPuuid);
    } finally {
      setJoining(false);
    }
  };

  const decline = () => {
    roomsClient.declineRoomInvite(invitation.fromPuuid);
    invitationStore.removeInvitation(invitation.fromPuuid);
  };

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-2xl border border-accent/40 bg-bg/95 p-4 shadow-glass backdrop-blur-xl",
        className
      )}
    >
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-strong to-accent ring-1 ring-white/20">
        <Gamepad2 className="h-4 w-4 text-white" aria-hidden />
      </span>
      <p className="m-0 min-w-40 flex-1 break-words text-sm leading-5 text-white/80">
        <span className="block font-semibold text-white">
          {name} invites you to their room
        </span>
        {inRoom && `Leave your room and join ${name}'s?`}
      </p>
      <div className="ml-auto flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={decline}
          disabled={joining}
        >
          Decline
        </Button>
        <Button
          size="sm"
          onClick={() => void join()}
          disabled={!summonerName}
          loading={joining}
        >
          {inRoom ? "Leave and join" : "Join"}
        </Button>
      </div>
    </div>
  );
}
