import { describe, expect, it } from "vitest";
import type { OwnedSkin, Selection } from "@/features/types";
import { rollSentence } from "@/features/utils/rollSentence";

const SKINS: OwnedSkin[] = [
  { id: 103000, name: "Ahri", chromas: [], championId: 103 },
  { id: 103001, name: "Dynasty Ahri", chromas: [], championId: 103 },
];

const say = (
  change: Partial<Selection>,
  skins = SKINS,
  shortcut: string | null = "Space"
) =>
  rollSentence(
    {
      championId: 103,
      championAlias: "Ahri",
      championName: "Ahri",
      skinId: 103001,
      chromaId: 0,
      locked: true,
      ...change,
    },
    skins,
    shortcut
  );

describe("rollSentence", () => {
  it("dit ce que l'app attend avant le verrouillage", () => {
    expect(say({ roll: "waiting", autoRoll: true })).toBe(
      "Lock in a champion. We'll roll a skin for you."
    );
    expect(say({ roll: "waiting", autoRoll: false })).toBe(
      "Lock in a champion, then press Space to roll."
    );
  });

  it("ne cite une touche que si elle marche", () => {
    expect(say({ roll: "paused" }, SKINS, "Alt+R")).toBe(
      "Auto-roll is off. Press Alt+R to roll."
    );
    expect(say({ roll: "paused" }, SKINS, null)).toBe(
      "Auto-roll is off. Hit Reroll for a skin."
    );
  });

  it("nomme le skin garde quand LoL refuse", () => {
    expect(say({ roll: "refused" })).toBe(
      "League refused the change. You still have Dynasty Ahri."
    );
    expect(say({ roll: "refused", skinId: 103000 })).toBe(
      "League refused the change. You still have Ahri's base skin."
    );
    // CommunityDragon en panne : pas de nom de champion.
    expect(say({ roll: "refused", skinId: 103000, championName: "" })).toBe(
      "League refused the change. You still have the base skin."
    );
  });

  it("dit pourquoi il n'y a rien a tirer", () => {
    expect(say({ roll: "nothing-to-roll" })).toBe(
      "Everything else for Ahri is excluded, so you get the base skin."
    );
    expect(say({ roll: "nothing-to-roll" }, SKINS.slice(0, 1))).toBe(
      "You only own the base skin for Ahri. Nothing to roll."
    );
    expect(say({ roll: "nothing-to-roll" }, [])).toBe(
      "You don't own a skin for Ahri. Nothing to roll."
    );
  });

  it("rappelle le verrou reste en place apres une selection annulee", () => {
    expect(say({ roll: "kept" })).toBe("Skin kept for this game.");
    expect(say({ roll: "kept", championId: 0 })).toMatch(/Unlock it/);
  });
});
