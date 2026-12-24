/**
 * useCoachmark — gates a single one-shot coachmark on the persistent
 * onboarding state.
 *
 * Returns `{ visible, dismiss }`. The coachmark is visible iff:
 *   - the onboarding state has been hydrated from main (no flicker pre-IPC)
 *   - the welcome flow is completed (we don't compete with it)
 *   - the key has not yet been marked completed
 *   - the caller's `ready` flag is true (caller decides when context is right
 *     to show the coachmark — e.g. "champion is locked", "in a room", ...)
 *   - no other coachmark has been shown during this champion select: two
 *     callouts at once get closed unread
 *
 * Dismissing flips the persistent flag via the existing IPC, so the
 * coachmark never reappears across launches.
 */

import { useCallback, useEffect, useState } from "react";
import { api } from "@/features/api";
import { useGameflow } from "@/features/hooks/useGameflow";
import { useOnboarding } from "./useOnboarding";
import type { OnboardingKey } from "./onboardingStore";

// Keys that drive a couche-3 coachmark (welcomeCompleted/consentRecorded are
// gated elsewhere — keeping the type narrow prevents a misuse like
// `useCoachmark("welcomeCompleted")`).
export type CoachmarkKey = Exclude<
  OnboardingKey,
  "welcomeCompleted" | "consentRecorded"
>;

/**
 * The coachmark of the current champion select, kept once dismissed so that the
 * next one waits for the next game. First ready wins; on a tie, effects run in
 * call order.
 */
let current: CoachmarkKey | null = null;

// Pas dans l'effet : la page qui montrait la bulle est peut-etre fermee quand
// la selection se termine.
api.onPhase((phase) => {
  if (phase !== "ChampSelect") current = null;
});

export function useCoachmark(key: CoachmarkKey, ready: boolean) {
  const { state, hydrated, markCompleted } = useOnboarding();
  const inChampSelect = useGameflow() === "ChampSelect";
  const wanted =
    inChampSelect && hydrated && state.welcomeCompleted && !state[key] && ready;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (wanted) current ??= key;
    setVisible(wanted && current === key);
  }, [wanted, key]);

  const dismiss = useCallback(async () => {
    await markCompleted(key);
  }, [markCompleted, key]);

  return { visible, dismiss };
}
