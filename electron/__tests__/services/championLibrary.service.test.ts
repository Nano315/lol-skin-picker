import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LcuWatcher } from "../../services/lcuWatcher";

const lol = vi.hoisted(() => ({
  champions: [] as unknown[],
  down: false,
  asked: 0,
}));
const reply = (body: unknown, status = 200) => ({
  ok: status === 200,
  status,
  json: async () => body,
});
vi.mock("../../utils/lcuFetch", () => ({
  lcuFetch: async (url: string) => {
    if (url.endsWith("/current-summoner")) return reply({ summonerId: 1 });
    if (lol.down) return reply({ errorCode: "RPC_ERROR" }, 500);
    if (url.endsWith("/champions")) {
      lol.asked++;
      return reply(lol.champions);
    }
    return reply([]);
  },
}));
vi.mock("../../logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

const ensureAliasMap = vi.hoisted(() => vi.fn());
vi.mock("../../utils/communityDragon", () => ({
  ensureAliasMap,
  getChampionAlias: () => "",
}));

import { ChampionLibraryService } from "../../services/championLibrary.service";

const ahri = { id: 103, alias: "Ahri", name: "Ahri", owned: true };
const newLibrary = () =>
  new ChampionLibraryService({
    creds: { protocol: "https", port: "1", password: "x" },
  } as unknown as LcuWatcher);

beforeEach(() => Object.assign(lol, { champions: [ahri], down: false, asked: 0 }));

describe("ChampionLibraryService quand LoL n'est pas pret", () => {
  it("echoue au lieu d'annoncer une liste vide, puis se rattrape", async () => {
    const library = newLibrary();
    lol.down = true;
    await expect(library.getOwnedChampions()).rejects.toThrow();
    await expect(library.getSkinsForChampion(103)).rejects.toThrow();
    lol.down = false;
    expect(await library.getOwnedChampions()).toHaveLength(1);
  });

  it("redemande une liste vide, mais partage et garde une vraie liste", async () => {
    const library = newLibrary();
    lol.champions = [];
    expect(await library.getOwnedChampions()).toEqual([]);
    lol.champions = [ahri];
    await Promise.all([library.getOwnedChampions(), library.getOwnedChampions()]);
    expect(await library.getOwnedChampions()).toHaveLength(1);
    expect(lol.asked).toBe(2);
  });
});

describe("ChampionLibraryService quand CommunityDragon est en panne", () => {
  const ownedAliases = async () =>
    (await newLibrary().getOwnedChampions()).map((c) => c.alias);

  beforeEach(() => {
    ensureAliasMap.mockReset();
  });

  it("ne l'attend pas quand LoL donne tous les noms", async () => {
    ensureAliasMap.mockReturnValue(new Promise(() => {})); // ne repond jamais
    lol.champions = [ahri];
    expect(await ownedAliases()).toEqual(["Ahri"]);
  });

  it("garde les champions dont LoL donne le nom", async () => {
    ensureAliasMap.mockRejectedValue(new Error("ECONNREFUSED"));
    lol.champions = [ahri, { id: 99, name: "Lux", owned: true }];
    expect(await ownedAliases()).toEqual(["Ahri"]);
  });
});
