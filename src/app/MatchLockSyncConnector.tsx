/**
 * Bridges the local Match Lock state to the rooms server, and releases the
 * lock once a game was played.
 *
 * Subscribes to:
 *  - `matchLockStore` for local lock toggles (and that release)
 *  - `roomsClient` for room joins (via its room-state subscription) so we can
 *    push the current lock value once we land in a room
 *
 * Emits `set-skin-lock` over the rooms socket whenever either side changes
 * the effective state. Idempotent — the backend short-circuits no-op writes.
 */

import { useEffect, useRef } from "react";
import { useGameflow } from "@/features/hooks/useGameflow";
import { matchLockStore } from "@/features/matchLock/matchLockStore";
import { roomsClient } from "@/features/roomsClient";

// Phases that indicate the user actually entered a game (post-draft). The
// match lock auto-reset only fires after leaving one of these — otherwise a
// champ-select dodge would silently disarm the lock that the user set up for
// the next try.
const POST_GAME_PHASES = new Set([
  "InProgress",
  "WaitingForStats",
  "PreEndOfGame",
  "EndOfGame",
]);

export function MatchLockSyncConnector() {
  const phase = useGameflow();
  const prevPhaseRef = useRef<string | null>(null);

  // Auto-reset when leaving the post-game phases (per-game default). A
  // ChampSelect → Lobby transition (dodge) intentionally does NOT reset:
  // the user's lock should survive into the next attempt.
  useEffect(() => {
    const prev = prevPhaseRef.current;
    if (prev && POST_GAME_PHASES.has(prev) && !POST_GAME_PHASES.has(phase)) {
      matchLockStore.setLocked(false);
    }
    prevPhaseRef.current = phase;
  }, [phase]);

  // Track the (roomId, locked) pair we last broadcast so we don't spam the
  // server with identical state on every re-render or unrelated room update.
  const lastSyncedRef = useRef<{ roomId: string | null; locked: boolean }>({
    roomId: null,
    locked: false,
  });

  useEffect(() => {
    const sync = () => {
      const room = roomsClient.getCurrentRoom();
      const roomId = room?.id ?? null;
      const locked = matchLockStore.getLocked();
      const last = lastSyncedRef.current;

      // Room left → forget the previous sync so a future re-join re-pushes.
      if (!roomId) {
        lastSyncedRef.current = { roomId: null, locked };
        return;
      }

      // Room entered or lock changed → push.
      if (last.roomId !== roomId || last.locked !== locked) {
        roomsClient.setSkinLock(locked);
        lastSyncedRef.current = { roomId, locked };
      }
    };

    const unsubLock = matchLockStore.subscribe(sync);
    const unsubRoom = roomsClient.subscribe(sync);

    // subscribe() fires immediately with current state, so an initial push
    // will land if we already have both pieces.

    return () => {
      unsubLock();
      unsubRoom();
    };
  }, []);

  return null;
}
