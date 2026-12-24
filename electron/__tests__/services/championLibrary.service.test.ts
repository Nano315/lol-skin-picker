import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LcuWatcher } from "../../services/lcuWatcher";

const lol = vi.hoisted(() => ({ champions: [] as unknown[] }));
const reply = (body: unknown) => ({
  ok: true,
  status: 200,
  json: async () => body,
});
vi.mock("../../utils/lcuFetch", () => ({
  lcuFetch: async (url: string) => {
    if (url.endsWith("/current-summoner")) return reply({ summonerId: 1 });
    if (url.endsWith("/champions")) return reply(lol.champions);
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

describe("ChampionLibraryService quand CommunityDragon est en panne", () => {
  const ownedAliases = async () => {
    const creds = { protocol: "https", port: "1", password: "x" };
    const library = new ChampionLibraryService({
      creds,
    } as unknown as LcuWatcher);
    return (await library.getOwnedChampions()).map((c) => c.alias);
  };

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
