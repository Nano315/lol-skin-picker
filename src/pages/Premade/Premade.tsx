import { useSelection } from "@/features/hooks/useSelection";
import { useRooms } from "@/features/hooks/useRooms";
import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import Header from "@/components/layout/Header";
import { useConnection } from "@/features/hooks/useConnection";
import { useGameflow } from "@/features/hooks/useGameflow";
import { useSummonerName } from "@/features/hooks/useSummonerName";
import type { RoomMember } from "@/features/roomsClient";
import RerollActions from "@/components/controls/RerollActions";
import RollStatus from "@/components/skin/RollStatus";
import { InvitationCard } from "@/components/social/InvitationCard";
import { api } from "@/features/api";
import { roomsClient } from "@/features/roomsClient";
import { useOwnedSkins } from "@/features/hooks/useOwnedSkins";
import {
  useReceivedInvites,
  useSentInvites,
} from "@/features/hooks/useInvitations";
import { findRoomCode, inviteText } from "@/features/premade/invite";
import { roomPlayers, roomSentence } from "@/features/premade/roomStatus";
import { teamActionLabel } from "@/features/premade/teamAction";
import { displayName } from "@/features/utils/displayText";
import { ConnectionStatusIndicator } from "@/components/ConnectionStatusIndicator";
import {
  SyncFlashOverlay,
  GlassCard,
  Reveal,
  GradientText,
  Button,
  CardHeader,
  Modal,
} from "@/components/ui";
import { RoomPlayer } from "@/components/rooms/RoomPlayer";
import { TeamThemes } from "@/components/rooms/TeamThemes";
import { useToast } from "@/features/hooks/useToast";
import { trackSkinergy } from "@/features/analytics/tracker";
import { useOnlineFriends } from "@/features/hooks/useOnlineFriends";
import { OnlineFriendsList } from "@/components/social/OnlineFriendsList";
import { AnimatePresence } from "framer-motion";
import {
  Copy,
  LogOut,
  Plus,
  KeyRound,
  Sparkles,
  UserMinus,
  UserPlus,
  WifiOff,
} from "lucide-react";
import { EmptyState } from "@/components/empty/EmptyState";
import { cn } from "@/lib/utils";

/** Assez opaque pour que rien du decor ne passe sous le texte. */
const PANEL = "border border-white/[0.08] bg-bg/90 shadow-glass backdrop-blur-xl";

/** Fenetre ouverte par-dessus la room : une seule a la fois. */
type RoomDialog =
  | { kind: "invite" }
  | { kind: "leave" }
  | { kind: "kick"; member: RoomMember };

export function PremadePage() {
  const { showToast } = useToast();
  const { status, iconId } = useConnection();
  const phase = useGameflow();
  const [selection, setSelection] = useSelection();
  const skins = useOwnedSkins();
  const {
    room,
    joined,
    error,
    pending,
    canRetry,
    create,
    join,
    leave,
    retry,
    suggestedColorsMap,
    clearSuggestions,
  } = useRooms();
  const [code, setCode] = useState("");
  const [dialog, setDialog] = useState<RoomDialog | null>(null);
  const closeDialog = () => setDialog(null);

  // Sorti de la room pendant qu'une fenetre etait ouverte : elle ne doit pas
  // reapparaitre dans la suivante.
  useEffect(() => {
    if (!joined) setDialog(null);
  }, [joined]);

  // Les suggestions ne valent que pour la partie en cours.
  useEffect(() => {
    if (phase !== "ChampSelect") clearSuggestions();
  }, [phase, clearSuggestions]);

  // State for sync flash overlay
  const [showSyncFlash, setShowSyncFlash] = useState<string | null>(null);

  // RoomSyncConnector applique la combinaison et l'annonce ; ici, le seul halo.
  useEffect(
    () =>
      roomsClient.onGroupCombo(({ color }) => {
        if (color) setShowSyncFlash(color);
      }),
    []
  );

  const isConnected = status === "connected";
  const summonerName = useSummonerName(status);
  const canUseRooms = isConnected && !!summonerName;

  // Online friends (Story 4.4) - consumes global presenceStore
  const { onlineFriends } = useOnlineFriends();
  const invitations = useReceivedInvites();
  const sentInvites = useSentInvites(room?.code);

  // Names of members currently in the room (used to disable the invite action
  // for friends who have already joined).
  const roomMemberNames = useMemo(
    () => room?.members.map((m) => m.name) ?? [],
    [room?.members]
  );

  // Auto-create-and-invite flow: a FriendCard can request "ensure a room
  // exists, then give me its code". If we already have a room, we return its
  // code synchronously; otherwise we create one on the fly and return the
  // fresh code. Concurrent callers share a single in-flight creation so we
  // don't spawn multiple rooms when several cards are clicked at once.
  const ensureRoomInFlight = useRef<Promise<string | null> | null>(null);
  const ensureRoom = useCallback(async (): Promise<string | null> => {
    const existing = roomsClient.getCurrentRoom();
    if (existing?.code) return existing.code;
    if (!summonerName || !canUseRooms) return null;
    if (ensureRoomInFlight.current) return ensureRoomInFlight.current;

    const creation = (async () => {
      const newRoom = await create(summonerName);
      return newRoom?.code ?? null;
    })();
    ensureRoomInFlight.current = creation;
    try {
      return await creation;
    } finally {
      ensureRoomInFlight.current = null;
    }
  }, [summonerName, canUseRooms, create]);

  const copyInvite = async () => {
    const roomCode = await ensureRoom();
    if (!roomCode) return; // creation refusee : le bandeau dit pourquoi
    try {
      await navigator.clipboard.writeText(inviteText(roomCode));
      showToast({
        type: "success",
        message: "Invite copied. Paste it to your friend.",
      });
    } catch {
      showToast({
        type: "error",
        message: `Couldn't copy. Send your friend this code: ${roomCode}`,
        duration: 10_000,
      });
    }
  };
  const copyInviteButton = (
    <Button
      variant="secondary"
      size="sm"
      onClick={copyInvite}
      disabled={!!pending}
      icon={<Copy className="h-3.5 w-3.5" aria-hidden />}
    >
      Copy invite
    </Button>
  );

  // Track skinergy matches
  const prevSynergyCountRef = useRef(0);
  useEffect(() => {
    const synergyCount = room?.synergy?.colors?.length ?? 0;
    // Only track when synergy count increases (new match found)
    if (synergyCount > 0 && synergyCount > prevSynergyCountRef.current) {
      trackSkinergy(synergyCount);
    }
    prevSynergyCountRef.current = synergyCount;
  }, [room?.synergy?.colors]);

  const invitationList = invitations.length > 0 && (
    <ul
      aria-label="Invitations"
      className="m-0 flex list-none flex-col gap-3 p-0"
    >
      {invitations.map((invitation) => (
        <li key={invitation.fromPuuid}>
          <InvitationCard invitation={invitation} />
        </li>
      ))}
    </ul>
  );

  /* ===================== VUE "PAS ENCORE DANS UNE ROOM" ===================== */

  if (!joined || !room) {
    // LoL must be running for any room action to do anything (we need a
    // summonerName for create/join, and the friends presence list comes from
    // the LCU). Replacing the disabled-buttons soup with a focused
    // EmptyState makes the *why* explicit: nothing's broken, the client just
    // isn't here yet.
    if (!canUseRooms) {
      return (
        <div className="app">
          <Header status={status} phase={phase} iconId={iconId} />
          <main className="relative flex flex-col items-center px-4 pb-12 pt-7">
            <div className="mx-auto w-full max-w-[720px] px-2 sm:px-4">
              <EmptyState
                icon={<WifiOff className="h-6 w-6" aria-hidden />}
                eyebrow="Premade"
                title={
                  <>
                    Launch <GradientText>League</GradientText> to play with
                    friends
                  </>
                }
                description="Rooms need your summoner name from the client. Open League, then create a room or join one."
                status={{
                  label: !isConnected
                    ? "Client not detected"
                    : "Loading your identity…",
                  tone: !isConnected ? "warning" : "info",
                }}
              />
            </div>
          </main>
        </div>
      );
    }

    return (
      <div className="app">
        <Header status={status} phase={phase} iconId={iconId} />
        <main className="relative flex flex-col items-center px-4 pb-12 pt-7">
          <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-2 sm:px-4">
            <ConnectionStatusIndicator
              error={error}
              isConnected={isConnected}
              onRetry={canRetry ? retry : undefined}
            />
            {invitationList}
            <div className="grid grid-cols-12 gap-6">
              {/* ---------- Create Room ---------- */}
              <Reveal delay={0} className="col-span-12 md:col-span-6">
                <GlassCard className="flex h-full flex-col gap-4">
                  <CardHeader
                    eyebrow="Create"
                    title={
                      <>
                        Start a <GradientText>new room</GradientText>
                      </>
                    }
                  />
                  <p className="m-0 text-sm leading-relaxed text-muted">
                    Create a room, then invite your friends.
                  </p>
                  <div className="mt-auto">
                    <Button
                      variant="primary"
                      size="lg"
                      className="w-full"
                      onClick={() => summonerName && create(summonerName)}
                      disabled={!!pending}
                      loading={pending === "create"}
                      icon={<Plus className="h-5 w-5" aria-hidden />}
                    >
                      {pending === "create" ? "Creating..." : "Create room"}
                    </Button>
                  </div>
                </GlassCard>
              </Reveal>

              {/* ---------- Join Room ---------- */}
              <Reveal delay={0.08} className="col-span-12 md:col-span-6">
                <GlassCard className="flex h-full flex-col gap-4">
                  <CardHeader
                    eyebrow="Join"
                    title={
                      <>
                        Enter a <GradientText>room code</GradientText>
                      </>
                    }
                  />
                  <p className="m-0 text-sm leading-relaxed text-muted">
                    Paste your friend&apos;s invite, or just the code.
                  </p>
                  <form
                    className="mt-auto flex flex-col gap-3 sm:flex-row sm:items-stretch"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (summonerName) void join(code.trim(), summonerName);
                    }}
                  >
                    <input
                      aria-label="Room code"
                      className={cn(
                        "flex-1 rounded-full border border-white/10 bg-black/30 px-5 py-3 text-sm text-white",
                        "placeholder:text-white/55",
                        "outline-none transition-colors duration-200",
                        "focus:border-white/30 focus:bg-black/40",
                        "focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
                        "disabled:cursor-not-allowed disabled:opacity-50"
                      )}
                      placeholder="Room code (e.g. H3KSCK8Q)"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      onPaste={(e) => {
                        const found = findRoomCode(
                          e.clipboardData.getData("text")
                        );
                        if (!found) return;
                        e.preventDefault();
                        setCode(found);
                      }}
                      disabled={!!pending}
                      maxLength={8}
                    />
                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      disabled={!code.trim() || !!pending}
                      loading={pending === "join"}
                      icon={<KeyRound className="h-4 w-4" aria-hidden />}
                    >
                      {pending === "join" ? "Joining..." : "Join room"}
                    </Button>
                  </form>
                </GlassCard>
              </Reveal>

              {/* ---------- Online Friends ---------- */}
              <Reveal delay={0.16} className="col-span-12">
                <GlassCard className="flex flex-col gap-4">
                  <CardHeader
                    eyebrow="Invite"
                    title={`Online friends (${onlineFriends.length})`}
                    trailing={copyInviteButton}
                  />
                  <OnlineFriendsList
                    friends={onlineFriends}
                    ensureRoom={ensureRoom}
                    isLcuConnected={isConnected}
                  />
                </GlassCard>
              </Reveal>
            </div>
          </div>
        </main>
      </div>
    );
  }

  /* ===================== VUE "DANS UNE ROOM" ===================== */

  const selfId = roomsClient.getMemberId();
  const isOwner = room.ownerId === selfId;
  const inChampSelect = isConnected && phase === "ChampSelect";
  const teamAction = isOwner
    ? teamActionLabel(room, selfId, inChampSelect)
    : null;
  // Soi d'abord ; le tri est stable, les autres gardent leur ordre d'arrivee.
  const players = roomPlayers(room, selfId, inChampSelect).sort(
    (a, b) => Number(b.isSelf) - Number(a.isSelf)
  );
  const teamButton = isOwner && (
    <Button
      size="lg"
      className="flex-[2] max-lg:px-4"
      icon={<Sparkles className="h-5 w-5 shrink-0" aria-hidden />}
      onClick={() => roomsClient.requestGroupReroll()}
      disabled={!teamAction}
      title={
        teamAction
          ? "New team theme for everyone ready"
          : "No team theme to roll"
      }
    >
      {teamAction ?? "Reroll team"}
    </Button>
  );
  const inviteAnswers = sentInvites
    .filter((i) => i.status === "sent" || i.status === "declined")
    .map(
      (i) =>
        `${displayName(i.name)} ${
          i.status === "sent" ? "hasn't answered yet" : "declined"
        }`
    );

  return (
    <div className="app">
      <Header status={status} phase={phase} iconId={iconId} />
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-2.5 py-3">
        <ConnectionStatusIndicator
          error={error}
          isConnected={isConnected}
          onRetry={canRetry ? retry : undefined}
        />
        {/* Pendant la selection, l'equipe garde toute la place. */}
        {!inChampSelect && invitationList}

        <header className={cn(PANEL, "flex flex-col gap-2 rounded-2xl px-4 py-2")}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 className="m-0 text-base font-semibold text-white">
              Room{" "}
              <span className="select-all font-mono tracking-[0.08em]">
                {room.code}
              </span>
            </h2>
            {copyInviteButton}
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={() =>
                room.members.length > 1
                  ? setDialog({ kind: "leave" })
                  : leave()
              }
              icon={<LogOut className="h-4 w-4" aria-hidden />}
            >
              Leave room
            </Button>
          </div>
          <p
            role="status"
            className="m-0 text-xl font-bold leading-7 text-white"
          >
            {roomSentence(room, selfId, inChampSelect)}
          </p>
        </header>

        <ul
          className={cn(
            "m-0 flex flex-1 list-none flex-col gap-1.5 p-0",
            inChampSelect ? "[&>li]:max-h-36" : "[&>li]:max-h-20"
          )}
        >
          {players.map((player) => {
            const member = room.members.find((m) => m.id === player.id)!;
            return (
              <RoomPlayer
                key={player.id}
                member={member}
                player={player}
                skinName={
                  player.isSelf
                    ? skins.find((s) => s.id === member.skinId)?.name
                    : undefined
                }
                state={
                  player.isSelf && inChampSelect ? (
                    <RollStatus
                      selection={selection}
                      skins={skins}
                      className="text-sm"
                    />
                  ) : undefined
                }
                suggestion={isOwner ? suggestedColorsMap[player.id] : undefined}
                onKick={
                  isOwner && !player.isSelf
                    ? () => setDialog({ kind: "kick", member })
                    : undefined
                }
              />
            );
          })}
          {room.members.length < 5 && (
            <li className="flex flex-wrap items-center gap-x-4 rounded-2xl border border-dashed border-white/20 pr-4 text-sm">
              <button
                type="button"
                onClick={() => setDialog({ kind: "invite" })}
                className="flex min-h-12 flex-1 items-center gap-3 rounded-2xl px-4 font-semibold text-white/90 transition-colors hover:bg-white/[0.05] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-strong/90"
              >
                <UserPlus className="h-4 w-4" aria-hidden />
                Invite a friend
              </button>
              <span role="status" className="text-white/75">
                {inviteAnswers.join(" · ")}
              </span>
            </li>
          )}
        </ul>

        {/* Hors selection, seul un chef que l'equipe attend a quelque chose a lancer. */}
        {(inChampSelect || teamAction) && (
          <div
            className={cn(
              PANEL,
              "sticky bottom-3 z-10 flex flex-col gap-3 rounded-3xl p-4"
            )}
          >
            <TeamThemes room={room} selfId={selfId} />
            {inChampSelect ? (
              <RerollActions
                room
                selection={selection}
                skins={skins}
                onChanged={() => api.getSelection().then(setSelection)}
              >
                {teamButton}
              </RerollActions>
            ) : (
              teamButton
            )}
          </div>
        )}
      </main>

      {/* Sync Flash Overlay */}
      {showSyncFlash && (
        <SyncFlashOverlay
          color={showSyncFlash}
          onComplete={() => setShowSyncFlash(null)}
        />
      )}

      <AnimatePresence>
        {dialog?.kind === "invite" && (
          <Modal
            key="invite"
            title="Invite a friend"
            icon={<UserPlus className="h-4 w-4" aria-hidden />}
            onClose={closeDialog}
            footer={copyInviteButton}
          >
            <OnlineFriendsList
              friends={onlineFriends}
              currentRoomCode={room.code}
              roomMemberNames={roomMemberNames}
              isLcuConnected={isConnected}
            />
          </Modal>
        )}
        {dialog?.kind === "leave" && (
          <Modal
            key="leave"
            title="Leave the room?"
            icon={<LogOut className="h-4 w-4" aria-hidden />}
            danger
            onClose={closeDialog}
            footer={
              <ConfirmButtons
                cancel="Stay"
                confirm="Leave room"
                onCancel={closeDialog}
                onConfirm={leave}
              />
            }
          >
            <p className="m-0">
              Your friends stay in it
              {isOwner && ", and one of them becomes the room owner"}. You can
              come back with the code {room.code}.
            </p>
          </Modal>
        )}
        {dialog?.kind === "kick" && (
          <Modal
            key="kick"
            title={`Remove ${displayName(dialog.member.name)}?`}
            icon={<UserMinus className="h-4 w-4" aria-hidden />}
            danger
            onClose={closeDialog}
            footer={
              <ConfirmButtons
                cancel="Cancel"
                confirm="Remove"
                onCancel={closeDialog}
                onConfirm={() => {
                  roomsClient.kickMember(dialog.member.id);
                  closeDialog();
                }}
              />
            }
          >
            <p className="m-0">
              They won&apos;t be able to come back to this room.
            </p>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------- Local primitives (scoped to Rooms) ---------- */

function ConfirmButtons({
  cancel,
  confirm,
  onCancel,
  onConfirm,
}: {
  cancel: string;
  confirm: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <>
      <Button variant="secondary" className="flex-1" onClick={onCancel}>
        {cancel}
      </Button>
      <Button variant="danger" className="flex-1" onClick={onConfirm}>
        {confirm}
      </Button>
    </>
  );
}
