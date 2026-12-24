import { describe, expect, it } from "vitest";
import { projectRoomForCompanion } from "@/features/companion/projectRoom";
import type { RoomMember, RoomState } from "@/features/roomsClient";

const member = (over: Partial<RoomMember> & { id: string }): RoomMember => ({
  name: `player-${over.id}`,
  championId: 0,
  championAlias: "",
  skinId: 0,
  chromaId: 0,
  ...over,
});

const room = (over: Partial<RoomState> = {}): RoomState => ({
  id: "room-1",
  code: "ABCD1234",
  ownerId: "m1",
  members: [member({ id: "m1" }), member({ id: "m2" })],
  ...over,
});

describe("projectRoomForCompanion", () => {
  it("renvoie null hors room", () => {
    expect(projectRoomForCompanion(null, "m1")).toBeNull();
    expect(projectRoomForCompanion(undefined, "m1")).toBeNull();
  });

  it("marque owner et self sur le bon membre", () => {
    const state = projectRoomForCompanion(room(), "m2");
    expect(state?.members.find((m) => m.id === "m2")?.isSelf).toBe(true);
    expect(state?.members.find((m) => m.id === "m1")?.isSelf).toBe(false);
    expect(state?.members.find((m) => m.id === "m1")?.isOwner).toBe(true);
    expect(state?.members.find((m) => m.id === "m2")?.isOwner).toBe(false);
  });

  it("borne les pseudos avant qu'ils traversent le relais IPC", () => {
    const state = projectRoomForCompanion(
      room({ members: [member({ id: "m1", name: "x".repeat(200) })] }),
      "m1"
    );
    const name = state?.members[0]?.name ?? "";
    // 24 caracteres + l'ellipse ajoutee par `displayName`.
    expect(name.length).toBeLessThanOrEqual(25);
    expect(name.endsWith("…")).toBe(true);
  });

  describe("avec un theme possible", () => {
    const withTheme = room({
      members: [
        member({ id: "m1", championId: 103, isReady: true }),
        member({ id: "m2", championId: 99, isReady: true }),
        member({ id: "m3", isReady: false }),
      ],
      synergy: {
        colors: [
          {
            type: "sameColor",
            color: "#22d3ee",
            members: ["m1", "m2"],
            coverage: 2,
            combinationCount: 4,
          },
        ],
        skinLines: [],
      },
    });

    it("dit qui on attend, comme la fenetre", () => {
      const state = projectRoomForCompanion(withTheme, "m2");
      expect(state?.sentence).toBe(
        "Waiting for player-m3 to lock in. 2 of 3 ready."
      );
      expect(state?.members.map((m) => m.status)).toEqual([
        "ready",
        "ready",
        "choosing",
      ]);
    });

    it("ne propose le bouton d'equipe qu'au proprietaire", () => {
      const action = (over: Partial<RoomState>, selfId: string | null) =>
        projectRoomForCompanion({ ...withTheme, ...over }, selfId)?.teamAction;

      expect(action({}, "m1")).toBe("Start without player-m3");
      expect(action({}, "m2")).toBeNull();
      // getMemberId() est null avant l'attribution du token : sans le garde
      // `!!selfId`, un ownerId lui aussi vide aurait rendu tout le monde owner.
      expect(action({ ownerId: "" }, null)).toBeNull();
    });
  });

  it("reporte le match lock de chaque membre", () => {
    const state = projectRoomForCompanion(
      room({
        members: [
          member({ id: "m1", lockedSkin: true }),
          member({ id: "m2" }),
        ],
      }),
      "m1"
    );
    expect(state?.members.find((m) => m.id === "m1")?.lockedSkin).toBe(true);
    // `lockedSkin` est optionnel (absent des payloads V1/V2) : son absence doit
    // se lire "non verrouille", pas "undefined".
    expect(state?.members.find((m) => m.id === "m2")?.lockedSkin).toBe(false);
  });
});
