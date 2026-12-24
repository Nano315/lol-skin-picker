import { describe, expect, it } from "vitest";
import { teamActionLabel } from "@/features/premade/teamAction";
import type { RoomState } from "@/features/roomsClient";

const COLOR = {
  type: "sameColor",
  color: "#fff",
  members: ["a", "b"],
  coverage: 2,
  combinationCount: 1,
} as const;

/** Une room a l'etat voulu : les noms en majuscules sont prets. */
const room = (names: string[], colors: (typeof COLOR)[] = [COLOR]) =>
  ({
    members: names.map((name) => ({
      id: name.toLowerCase(),
      name,
      isReady: name === name.toUpperCase(),
    })),
    synergy: { colors, skinLines: [] },
  }) as unknown as RoomState;

describe("teamActionLabel", () => {
  it.each([
    ["tout le monde a repondu", ["ME", "KIRA", "ZED"], true, "Reroll team"],
    ["un joueur manque", ["ME", "KIRA", "zed"], true, "Start without zed"],
    ["plusieurs manquent", ["ME", "KIRA", "zed", "lux"], true, "Start without 2 players"],
    ["je choisis encore mon champion", ["me", "KIRA", "ZED"], true, null],
    ["l'equipe joue sans moi", ["me", "KIRA", "ZED"], false, "Start without me"],
    ["la partie est lancee", ["ME", "KIRA", "ZED"], false, null],
  ])("%s", (_case, names, inChampSelect, label) => {
    expect(teamActionLabel(room(names), "me", inChampSelect)).toBe(label);
  });

  it("n'a rien a lancer sans theme commun", () => {
    expect(teamActionLabel(room(["ME", "KIRA"], []), "me", true)).toBeNull();
  });
});
