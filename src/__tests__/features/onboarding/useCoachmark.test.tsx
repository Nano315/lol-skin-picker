import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  state: { welcomeCompleted: true } as Record<string, boolean>,
  setPhase: [] as Array<(phase: string) => void>,
}));

vi.mock("@/features/api", () => ({
  api: {
    getPhase: () => new Promise(() => {}),
    onPhase: (cb: (phase: string) => void) => {
      h.setPhase.push(cb);
      return () => {};
    },
  },
  onboardingApi: {
    getState: async () => h.state,
    markCompleted: async (key: string) => (h.state = { ...h.state, [key]: true }),
  },
}));

import {
  useCoachmark,
  type CoachmarkKey,
} from "@/features/onboarding/useCoachmark";

function Hint({ id }: { id: CoachmarkKey }) {
  const { visible, dismiss } = useCoachmark(id, true);
  return visible ? <button onClick={dismiss}>{id}</button> : null;
}

const phase = (next: string) =>
  act(async () => h.setPhase.forEach((set) => set(next)));
const shown = () => screen.queryAllByRole("button").map((b) => b.textContent);

describe("useCoachmark", () => {
  afterEach(cleanup);

  it("montre une seule bulle par selection, la suivante a la partie d'apres", async () => {
    render(
      <>
        <Hint id="rerollCoachSeen" />
        <Hint id="matchLockCoachSeen" />
      </>
    );
    await phase("ChampSelect");
    expect(shown()).toEqual(["rerollCoachSeen"]);

    await act(async () => screen.getByRole("button").click());
    expect(shown()).toEqual([]);

    await phase("InProgress");
    await phase("ChampSelect");
    expect(shown()).toEqual(["matchLockCoachSeen"]);
  });
});
