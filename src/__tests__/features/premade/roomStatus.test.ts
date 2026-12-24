import { describe, expect, it } from "vitest";
import {
  roomPlayers,
  roomSentence,
  suggestedTheme,
  teamThemes,
} from "@/features/premade/roomStatus";
import type {
  GroupSkinOption,
  RoomMember,
  RoomState,
} from "@/features/roomsClient";

const BLUE = "rgba(39,84,204,0.5)";
const RED = "rgba(211,53,40,0.5)";
const SPIRIT = { skinLineId: 1, skinLineName: "Spirit Blossom" };

const base: GroupSkinOption = { skinId: 10, chromaId: 0, auraColor: null, ...SPIRIT };
const blue: GroupSkinOption = { skinId: 10, chromaId: 11, auraColor: BLUE, ...SPIRIT };
const plain: GroupSkinOption = { skinId: 20, chromaId: 0, auraColor: null };

const player = (id: string, over: Partial<RoomMember> = {}): RoomMember => ({
  id,
  name: id[0].toUpperCase() + id.slice(1),
  championId: 103,
  championAlias: "Ahri",
  skinId: 20,
  chromaId: 0,
  isReady: true,
  options: [base, blue, plain],
  ...over,
});
const choosing = { championId: 0, isReady: false, options: undefined };
const loading = { isReady: false, options: undefined };

const themes = (color: string[], line: string[] = []) => ({
  colors: color.length
    ? [{ type: "sameColor", color: BLUE, members: color, coverage: 1, combinationCount: 1 }]
    : [],
  skinLines: line.length
    ? [{ type: "skinLine", ...SPIRIT, members: line, coverage: 1, combinationCount: 1 }]
    : [],
});
const room = (members: RoomMember[], over: object = {}) =>
  ({
    id: "room",
    code: "ABCD1234",
    ownerId: "me",
    members,
    synergy: themes(["me", "kira"]),
    ...over,
  }) as unknown as RoomState;

describe("roomSentence", () => {
  const team = (...others: Partial<RoomMember>[]) => [
    player("me"),
    ...others.map((o, i) => player(["zed", "kira", "lux"][i], o)),
  ];

  it.each([
    ["seul", team(), "Invite a friend to match your skins."],
    ["un joueur choisit", team(choosing, {}), "Waiting for Zed to lock in. 2 of 3 ready."],
    ["deux joueurs choisissent", team(choosing, choosing), "Waiting for Zed and Kira to lock in. 1 of 3 ready."],
    ["trois joueurs choisissent", team(choosing, choosing, choosing), "Waiting for 3 players to lock in. 1 of 4 ready."],
    ["c'est moi qu'on attend", [player("me", choosing), player("zed")], "Waiting for you to lock in. 1 of 2 ready."],
    ["un joueur a perdu la connexion", team({ ...choosing, away: true }, {}), "Waiting for Zed to reconnect. 2 of 3 ready."],
    ["ses skins se chargent", team(loading, {}), "Loading skins for Zed. 2 of 3 ready."],
    ["tout le monde est pret", team({}, {}), "Everyone's ready."],
  ])("%s", (_case, members, sentence) => {
    expect(roomSentence(room(members), "me", true)).toBe(sentence);
  });

  it("dit quand rien n'est commun", () => {
    expect(
      roomSentence(room(team({}), { synergy: themes([]) }), "me", true)
    ).toBe("No shared theme this time. Everyone keeps their own skin.");
  });

  it("ne compte que ceux qui portent vraiment le theme applique", () => {
    const applied = {
      synergy: themes(["me", "zed", "kira"], ["me", "zed", "kira"]),
      activeSynergy: { type: "skinLine", ...SPIRIT },
    };
    // Kira garde son skin.
    const members = team({ skinId: 10, chromaId: 11 }, { lockedSkin: true });
    members[0].skinId = 10;
    expect(roomSentence(room(members, applied), "me", true)).toBe(
      "Team theme applied: Spirit Blossom. 2 of 3 players have it."
    );
  });

  it("entre deux parties, les choix de la derniere ne disent plus rien", () => {
    expect(roomSentence(room(team(choosing)), "me", false)).toMatch(
      /^Waiting for champion select\./
    );
    // L'equipe joue sans moi : la, on m'attend.
    expect(
      roomSentence(room([player("me", choosing), player("zed")]), "me", false)
    ).toMatch(/^Waiting for you/);
  });
});

it("donne a chaque joueur un etat, dans la partie et entre deux", () => {
  const members = [
    player("me"),
    player("zed", choosing),
    player("kira", loading),
    player("lux", { options: [] }),
    player("yone", { ...choosing, away: true }),
  ];
  const statuses = (inChampSelect: boolean) =>
    roomPlayers(room(members), "me", inChampSelect).map((p) => p.status);

  expect(statuses(true)).toEqual(["ready", "choosing", "loading", "no-skin", "away"]);
  expect(statuses(false)).toEqual(["idle", "idle", "idle", "idle", "away"]);
});

it("classe les themes par joueurs, les gammes devant a egalite, et allume l'applique", () => {
  const list = (over: object) =>
    teamThemes(room([player("me"), player("zed"), player("kira")], over), "me").map(
      ({ label, count, mine, active }) => ({ label, count, mine, active })
    );

  expect(list({ synergy: themes(["me", "zed"], ["zed", "kira"]) })).toEqual([
    { label: "Spirit Blossom", count: 2, mine: false, active: false },
    { label: "Blue", count: 2, mine: true, active: false },
  ]);
  expect(
    list({
      synergy: themes(["me", "zed", "kira"], ["zed", "kira"]),
      activeSynergy: { type: "sameColor", color: BLUE },
    })
  ).toEqual([
    { label: "Blue", count: 3, mine: true, active: true },
    { label: "Spirit Blossom", count: 2, mine: false, active: false },
  ]);
});

it("retrouve le theme que designe une suggestion", () => {
  const zed = player("zed", {
    options: [base, blue, plain, { skinId: 30, chromaId: 31, auraColor: RED }],
  });
  const suggested = (skinId: number, chromaId: number) =>
    suggestedTheme(zed, { skinId, chromaId });

  expect(suggested(10, 11)).toEqual({ label: "Blue", color: BLUE });
  expect(suggested(30, 31)).toEqual({ label: "Red", color: RED });
  expect(suggested(10, 0)).toEqual({ label: "Spirit Blossom", skinLineId: 1 });
  // Ni gamme ni couleur, ou un skin qu'il n'a pas : rien a appliquer.
  expect(suggested(20, 0)).toBeNull();
  expect(suggested(99, 98)).toBeNull();
});
