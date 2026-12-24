import { useSelection } from "@/features/hooks/useSelection";
import { useRooms } from "@/features/hooks/useRooms";
import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import Header from "@/components/layout/Header";
import { useConnection } from "@/features/hooks/useConnection";
import { useGameflow } from "@/features/hooks/useGameflow";
import { RoomMemberCard } from "@/components/RoomMemberCard";
import { useSummonerName } from "@/features/hooks/useSummonerName";
import type { RoomMember } from "@/features/roomsClient";
import ControlBar from "@/components/controls/ControlBar";
import AutoRollPill from "@/components/controls/AutoRollPill";
import { api } from "@/features/api";
import { roomsClient } from "@/features/roomsClient";
import { useOwnedSkins } from "@/features/hooks/useOwnedSkins";
import { computeChromaColor } from "@/features/chromaColor";
import { useOwnedOptions } from "@/features/premade/useOwnedOptions";
import { findRoomCode, inviteText } from "@/features/premade/invite";
import { displayName } from "@/features/utils/displayText";
import { findMemberBySummonerName } from "@/features/utils/summonerUtils";
import { ConnectionStatusIndicator } from "@/components/ConnectionStatusIndicator";
import {
  SyncProgressBar,
  SyncFlashOverlay,
  GlassCard,
  Reveal,
  GradientText,
  Button,
  CardHeader,
  Modal,
} from "@/components/ui";
import { SkinLineageSelector } from "@/components/rooms/SkinLineageSelector";
import { ChromaSelector } from "@/components/rooms/ChromaSelector";
import { Coachmark } from "@/components/coachmark/Coachmark";
import { useCoachmark } from "@/features/onboarding/useCoachmark";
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
  UserMinus,
  UserPlus,
  WifiOff,
} from "lucide-react";
import { EmptyState } from "@/components/empty/EmptyState";
import { cn } from "@/lib/utils";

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
    suggestColor,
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

  // Calcule par OwnedOptionsConnector (monte dans AppShell) : le calcul doit
  // survivre a la navigation, la page ne fait que le lire.
  const {
    options: skinOptions,
    isSyncing,
    progress: syncProgress,
  } = useOwnedOptions();

  // Track previous phase to detect when leaving ChampSelect
  const prevPhaseRef = useRef(phase);
  useEffect(() => {
    // Clear suggestions and reset selectors when phase changes from ChampSelect to something else
    if (prevPhaseRef.current === "ChampSelect" && phase !== "ChampSelect") {
      clearSuggestions();
      setActiveSkinLineId(null);
      setActiveChromaColor(null);
    }
    prevPhaseRef.current = phase;
  }, [phase, clearSuggestions]);

  // Track previous room members to clear suggestions when someone leaves
  const prevMemberIdsRef = useRef<string[]>([]);
  useEffect(() => {
    const currentMemberIds = room?.members.map((m) => m.id) ?? [];
    const prevMemberIds = prevMemberIdsRef.current;

    // Check if any member left
    const leftMembers = prevMemberIds.filter(
      (id) => !currentMemberIds.includes(id),
    );
    if (leftMembers.length > 0 && Object.keys(suggestedColorsMap).length > 0) {
      // Clear suggestions from members who left
      const hasLeftMemberSuggestion = leftMembers.some(
        (id) => suggestedColorsMap[id],
      );
      if (hasLeftMemberSuggestion) {
        clearSuggestions();
      }
    }

    prevMemberIdsRef.current = currentMemberIds;
  }, [room?.members, suggestedColorsMap, clearSuggestions]);

  // State for sync flash overlay
  const [showSyncFlash, setShowSyncFlash] = useState<string | null>(null);

  // Active sync states
  const [activeSkinLineId, setActiveSkinLineId] = useState<number | null>(null);
  const [activeChromaColor, setActiveChromaColor] = useState<string | null>(null);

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

  // --- Construction des 5 slots logiques (1..5) + ordre visuel 4-2-1-3-5 ---
  const orderedSlots = useMemo<
    { member: RoomMember | null; slotIndex: number }[]
  >(() => {
    const members = room?.members ?? [];

    if (members.length === 0) {
      return Array.from({ length: 5 }, (_, i) => ({
        member: null,
        slotIndex: i,
      }));
    }

    // memberId d'abord (fiable) ; le pseudo ne sert que de repli quand le
    // socket n'a pas encore rejoint la room.
    const selfId = roomsClient.getMemberId();
    const selfMember: RoomMember =
      (selfId ? members.find((m) => m.id === selfId) : undefined) ??
      findMemberBySummonerName(members, summonerName) ??
      members[0];

    const others = members.filter((m) => m !== selfMember);

    const logicalSlots: (RoomMember | null)[] = Array(5).fill(null);
    logicalSlots[0] = selfMember;

    for (let i = 0; i < 4 && i < others.length; i++) {
      logicalSlots[i + 1] = others[i];
    }

    const indexOrder = [3, 1, 0, 2, 4];

    return indexOrder.map((idx) => ({
      member: logicalSlots[idx],
      slotIndex: idx,
    }));
  }, [room?.members, summonerName]);

  const isOwner =
    !!room &&
    (() => {
      const selfId = roomsClient.getMemberId();
      if (selfId) return room.ownerId === selfId;
      // Repli avant l'attachement du socket : sert uniquement a l'affichage,
      // le serveur revalide toute action owner-only.
      const self = findMemberBySummonerName(room.members, summonerName);
      return !!self && room.ownerId === self.id;
    })();

  const handleApplySkinLine = (skinLineId: number | null) => {
    setActiveSkinLineId(skinLineId);
    if (skinLineId !== null) {
      setActiveChromaColor(null); // Deselect chroma when selecting a new skin line
      roomsClient.applySkinLineSynergy(skinLineId);
    } else {
      // Going back to "Default" — also reset chroma
      setActiveChromaColor(null);
    }
  };

  const handleApplyChroma = (color: string | null) => {
    setActiveChromaColor(color);
    if (color !== null) {
      // If no skin line is active, apply chroma directly
      // If a skin line IS active, keep the skin line and apply the chroma within that context
      roomsClient.requestGroupReroll({
        type: "sameColor",
        color,
        skinLineId: activeSkinLineId ?? undefined,
      });
    }
  };

  // Number of room members who have submitted owned-options for their locked
  // champion. This is the denominator used in synergy badges ("2/3" = 2 of 3
  // ready players share this option). Auto-updates on every room-state push
  // because `member.isReady` flips to true on `owned-options` and back to
  // false when the member changes champion.
  const readyMembersCount = useMemo(
    () => (room?.members ?? []).filter((m) => m.isReady).length,
    [room?.members]
  );

  // Filter chroma synergies by active skin line and recompute the per-color
  // member count contextual to that skin line.
  //
  // Without an active skin line, the badge shows "X/Y" where X = ready members
  // owning *any* skin in this color. With a skin line selected, the badge
  // narrows to "X/Y" = ready members owning a skin in that color **AND** in
  // the active skin line — because just owning a Coven skin AND a Star Guardian
  // pink skin doesn't mean you have a pink Star Guardian skin.
  const filteredChromaSynergies = useMemo(() => {
    if (!room?.synergy?.colors) return [];

    if (activeSkinLineId === null) {
      // No skin-line context: trust the server-computed members[] as-is.
      return room.synergy.colors;
    }

    // Build a per-color contextual member set by walking each ready member's
    // own options for ones matching (color × activeSkinLineId).
    const readyMembers = (room.members ?? []).filter((m) => m.isReady);
    const contextualMembersByColor = new Map<string, string[]>();
    for (const m of readyMembers) {
      const seen = new Set<string>();
      for (const opt of m.options ?? []) {
        if (
          opt.skinLineId === activeSkinLineId &&
          opt.auraColor &&
          !seen.has(opt.auraColor)
        ) {
          seen.add(opt.auraColor);
          const list = contextualMembersByColor.get(opt.auraColor) ?? [];
          list.push(m.id);
          contextualMembersByColor.set(opt.auraColor, list);
        }
      }
    }

    return room.synergy.colors
      .flatMap((c) => {
        const contextual = contextualMembersByColor.get(c.color);
        // Drop colors that no ready member owns within the active skin line.
        if (!contextual || contextual.length === 0) return [];
        // Override `members[]` with the contextual list so the badge shows the
        // skin-line-aware count. Other fields (coverage, combinationCount) are
        // preserved as-is — they're not displayed but kept stable for any
        // future consumer that relies on them.
        return [{ ...c, members: contextual }];
      })
      // Re-sort by the contextual member count (largest first) — the server's
      // original sort was based on the *global* members[], so once we narrow
      // it to the active skin line a color that was originally on top can
      // legitimately drop below others. `sort` is stable, so colors with the
      // same contextual count keep the server's tiebreaker order.
      .sort((a, b) => b.members.length - a.members.length);
  }, [room?.synergy?.colors, room?.members, activeSkinLineId]);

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

  // Couche 3 — coachmark on the synergy panel. Owner-only feature, fired the
  // first time the panel actually has something to act on (in champ select,
  // synergies computed). Showing it earlier — e.g. just on entering the page
  // — would point at empty selectors and confuse rather than teach.
  const hasSynergiesToActOn =
    isOwner &&
    phase === "ChampSelect" &&
    !!room?.synergy &&
    ((room.synergy.colors?.length ?? 0) > 0 ||
      (room.synergy.skinLines?.length ?? 0) > 0);
  const synergyCoach = useCoachmark("synergyCoachSeen", hasSynergiesToActOn);

  /* ===================== VUE "PAS ENCORE DANS UNE ROOM" ===================== */

  if (!joined) {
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
          <div className="mx-auto w-full max-w-[1200px] px-2 sm:px-4">
            <ConnectionStatusIndicator
              error={error}
              isConnected={isConnected}
              onRetry={canRetry ? retry : undefined}
            />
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

  const owner = room?.members.find((m) => m.id === room.ownerId);

  return (
    <div className="app">
      <Header status={status} phase={phase} iconId={iconId} />
      <main className="relative flex flex-col items-center px-4 pb-12 pt-7">
        <div className="mx-auto w-full max-w-[1200px] px-2 sm:px-4">
          <ConnectionStatusIndicator
            error={error}
            isConnected={isConnected}
            onRetry={canRetry ? retry : undefined}
          />
          <div className="grid grid-cols-12 gap-6">
            {/* ---------- Members Card ---------- */}
            <Reveal delay={0} className="col-span-12">
              <GlassCard className="flex flex-col gap-5">
                <CardHeader
                  eyebrow={
                    isOwner
                      ? "You're the room owner"
                      : `${displayName(owner?.name)}'s room`
                  }
                  title={
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <span>
                        Room{" "}
                        <span className="select-all font-mono tracking-[0.08em]">
                          {room?.code}
                        </span>
                      </span>
                      {copyInviteButton}
                    </span>
                  }
                  trailing={
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        (room?.members.length ?? 0) > 1
                          ? setDialog({ kind: "leave" })
                          : leave()
                      }
                      icon={<LogOut className="h-4 w-4" aria-hidden />}
                    >
                      Leave room
                    </Button>
                  }
                />

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                  {orderedSlots.map(({ member, slotIndex }) => {
                    const suggestion = member
                      ? suggestedColorsMap[member.id]
                      : undefined;

                    const handleApplySuggestion = () => {
                      if (!suggestion || !room || !member) return;
                      (async () => {
                        const color = await computeChromaColor({
                          championId: member.championId,
                          skinId: suggestion.skinId,
                          chromaId: suggestion.chromaId,
                        });
                        if (color)
                          roomsClient.requestGroupReroll({
                            type: "sameColor",
                            color,
                            sourceMemberId: member.id,
                          });
                      })();
                    };

                    const cardIsOwner =
                      !!member && !!room && room.ownerId === member.id;
                    // Owner sees a kick button on every other member's card.
                    // Self-card and empty slots get no button.
                    const canKickThisMember =
                      isOwner &&
                      !!member &&
                      !cardIsOwner; // never kick the owner (yourself)

                    return (
                      <RoomMemberCard
                        key={member?.id ?? `empty-${slotIndex}`}
                        member={member ?? undefined}
                        slotIndex={slotIndex}
                        isOwner={cardIsOwner}
                        onInvite={() => setDialog({ kind: "invite" })}
                        onKick={
                          canKickThisMember
                            ? (m) => setDialog({ kind: "kick", member: m })
                            : undefined
                        }
                        suggestedSkinId={
                          isOwner && suggestion ? suggestion.skinId : undefined
                        }
                        suggestedChromaId={
                          isOwner && suggestion ? suggestion.chromaId : undefined
                        }
                        onApplySuggestion={
                          isOwner && suggestion
                            ? handleApplySuggestion
                            : undefined
                        }
                      />
                    );
                  })}
                </div>
              </GlassCard>
            </Reveal>

            {/* ---------- Actions Card ---------- */}
            <Reveal delay={0.08} className="col-span-12">
              <GlassCard className="flex flex-col gap-4">
                <CardHeader
                  eyebrow="Actions"
                  title="Room controls"
                  // Dans le coin, pas centre contre la pile de titres.
                  trailing={<AutoRollPill className="-mt-1 self-start" />}
                />
                <div className="relative flex flex-col gap-3">
                  {isSyncing && (
                    <SyncProgressBar
                      progress={syncProgress}
                      label="Checking your skins..."
                    />
                  )}
                  {isOwner && room && room.synergy && phase === "ChampSelect" && (
                    <>
                      {/* No auto-dismiss on apply: like the rerollCoach,
                          owners might brush the selectors before noticing
                          the callout. "Got it" is the single dismissal
                          path so the hint stays around long enough to be
                          read. */}
                      <SkinLineageSelector
                        synergies={room.synergy.skinLines}
                        onApply={handleApplySkinLine}
                        activeId={activeSkinLineId}
                        totalMembers={readyMembersCount}
                        disabled={isSyncing}
                      />
                      <ChromaSelector
                        synergies={filteredChromaSynergies}
                        onApply={handleApplyChroma}
                        activeColor={activeChromaColor}
                        totalMembers={readyMembersCount}
                        disabled={isSyncing}
                      />
                      {/* Inline below the selectors, centered. Same reason
                          as rerollCoach — absolute-below-card placement is
                          unreliable when the Actions card sits at the
                          bottom of a scrollable page. */}
                      <Coachmark
                        visible={synergyCoach.visible}
                        onDismiss={synergyCoach.dismiss}
                        arrow="top"
                        className="mx-auto mt-3"
                        title="Pick the team theme"
                        description="Choose a skin line or a color. Everyone who owns one gets a matching skin."
                      />
                    </>
                  )}
                  <ControlBar
                    phase={phase}
                    status={status}
                    selection={selection}
                    skins={skins}
                    onChanged={() => api.getSelection().then(setSelection)}
                    room={room ?? undefined}
                    isOwner={isOwner || false}
                    skinOptions={skinOptions}
                    isSyncing={isSyncing}
                    syncProgress={syncProgress}
                    suggestColor={suggestColor}
                  />
                </div>
              </GlassCard>
            </Reveal>
          </div>
        </div>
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
              currentRoomCode={room?.code}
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
              come back with the code {room?.code}.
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
