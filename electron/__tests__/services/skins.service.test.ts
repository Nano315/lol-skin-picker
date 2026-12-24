import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Faux client LoL, partage entre le mock de `lcuFetch` et les tests.
const lol = vi.hoisted(() => ({
  champion: 0,
  inSession: false,
  selectedSkinId: 0,
  owned: true,
  skinsDown: false,
  patches: [] as number[],
}));

const reply = (body: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  text: async () => JSON.stringify(body),
});

vi.mock("../../utils/lcuFetch", () => ({
  lcuFetch: async (url: string, init?: { method?: string; body?: string }) => {
    const notFound = reply({ errorCode: "RESOURCE_NOT_FOUND" }, 404);
    if (url.endsWith("/current-summoner")) return reply({ summonerId: 1 });
    if (url.endsWith("/skins")) {
      if (lol.skinsDown) return notFound;
      const base = lol.champion * 1000;
      return reply(
        [base, base + 1, base + 2].map((id) => ({
          id,
          name: `Skin ${id}`,
          owned: lol.owned,
        }))
      );
    }
    if (url.endsWith("/chromas")) return reply([]);
    // Tout le reste n'existe que pendant la selection.
    if (!lol.inSession) return notFound;
    if (init?.method === "PATCH") {
      lol.selectedSkinId = JSON.parse(init.body ?? "{}").selectedSkinId;
      lol.patches.push(lol.selectedSkinId);
      return reply(null, 204);
    }
    if (url.endsWith("/current-champion")) return reply(lol.champion);
    if (url.endsWith("/my-selection"))
      return reply({ selectedSkinId: lol.selectedSkinId });
    return reply({ actions: [], localPlayerCellId: 0 });
  },
}));

vi.mock("ws", () => ({
  default: class {
    on() {}
    send() {}
    terminate() {}
  },
}));
vi.mock("../../logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

const addSkinToHistory = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("../../main/history", () => ({
  getHistorySettings: async () => ({ historySize: 5, historyEnabled: true }),
  loadHistory: async () => ({ skinHistory: {}, chromaHistory: {} }),
  addSkinToHistory,
  addChromaToHistory: vi.fn(),
}));
vi.mock("../../main/exclusions", () => ({ getExclusions: async () => [] }));

const alias = vi.hoisted(() => ({
  known: true,
  load: (): Promise<void> => Promise.resolve(),
}));
vi.mock("../../utils/communityDragon", () => ({
  ensureAliasMap: () => alias.load(),
  getChampionAlias: (id: number) => (id && alias.known ? "Ahri" : ""),
  getChampionName: (id: number) => (id && alias.known ? "Ahri" : ""),
}));

import { SkinsService } from "../../services/skins.service";

const AHRI = 103;
/** Un tour complet de la boucle du service. */
const TICK = 2500;

describe("SkinsService", () => {
  let skins: SkinsService;

  beforeEach(async () => {
    vi.useFakeTimers();
    Object.assign(lol, {
      champion: 0,
      inSession: false,
      selectedSkinId: 0,
      owned: true,
      skinsDown: false,
      patches: [],
    });
    Object.assign(alias, { known: true, load: () => Promise.resolve() });
    addSkinToHistory.mockClear();
    skins = new SkinsService();
    skins.setCreds({ protocol: "https", port: "1", password: "x" });
    await skins.start();
  });

  afterEach(() => {
    skins.stop();
    vi.useRealTimers();
  });

  const lock = async (championId: number) => {
    skins.onPhase("ChampSelect");
    Object.assign(lol, {
      inSession: true,
      champion: championId,
      selectedSkinId: championId * 1000,
    });
    await vi.advanceTimersByTimeAsync(TICK);
  };
  /** La selection disparait de l'API avant que la phase suivante soit lue. */
  const endSelection = async (...phases: string[]) => {
    Object.assign(lol, { inSession: false, champion: 0, selectedSkinId: 0 });
    await vi.advanceTimersByTimeAsync(TICK);
    for (const phase of phases) {
      if (phase === "InProgress") await skins.commitSelectionToHistory();
      skins.onPhase(phase);
    }
  };

  it("tire un skin a chaque partie, meme avec le meme champion", async () => {
    for (let game = 1; game <= 3; game++) {
      await lock(AHRI);
      expect(lol.patches).toHaveLength(game);
      await endSelection("GameStart", "InProgress", "EndOfGame", "Lobby");
    }
  });

  it("tire a nouveau apres une selection annulee", async () => {
    await lock(AHRI);
    await endSelection("Matchmaking", "ReadyCheck");
    await lock(AHRI);
    expect(lol.patches).toHaveLength(2);
  });

  it("ne relance pas le skin si LoL cesse de repondre en pleine selection", async () => {
    await lock(AHRI);
    skins.onPhase("Unknown");
    skins.onPhase("ChampSelect");
    await vi.advanceTimersByTimeAsync(TICK * 2);
    expect(lol.patches).toHaveLength(1);
  });

  it("vide la selection a l'ecran a l'entree de la suivante, pas avant", async () => {
    await lock(AHRI);
    const champions: number[] = [];
    skins.on("selection", (s) => champions.push(s.championId));
    await endSelection("InProgress", "Lobby");
    expect(champions).toEqual([]);
    skins.onPhase("ChampSelect");
    expect(champions).toEqual([0]);
  });

  it("dit quand les skins sont connus, meme si le joueur n'en a aucun", async () => {
    const loaded: boolean[] = [];
    skins.on("selection", (s) => loaded.push(s.skinsLoaded));

    lol.owned = false;
    await lock(AHRI);
    expect(loaded.pop()).toBe(true);

    await endSelection("Lobby", "ChampSelect");
    expect(loaded.pop()).toBe(false);
  });

  it("ne conclut pas « aucun skin » quand LoL refuse de les donner", async () => {
    lol.skinsDown = true;
    await lock(AHRI);
    expect(skins.getSelection()).toMatchObject({
      championId: AHRI,
      skinsLoaded: false,
    });
  });

  it("enregistre le skin joue, alors que la selection a deja disparu", async () => {
    await lock(AHRI);
    await endSelection("GameStart", "InProgress");
    expect(addSkinToHistory).toHaveBeenCalledTimes(1);
    expect(addSkinToHistory).toHaveBeenCalledWith(
      AHRI,
      expect.objectContaining({ skinId: lol.patches[0] }),
      5
    );
  });

  it("tire sans attendre CommunityDragon, et complete le nom quand il arrive", async () => {
    let arrive = () => {};
    alias.known = false;
    alias.load = () => new Promise((resolve) => (arrive = resolve));

    await lock(AHRI);
    expect(lol.patches).toHaveLength(1);
    expect(skins.getSelection().championAlias).toBe("");

    const names: string[] = [];
    skins.on("selection", (s) => names.push(s.championAlias));
    alias.known = true;
    arrive();
    await vi.advanceTimersByTimeAsync(0);
    expect(names).toEqual(["Ahri"]);
  });

  it("tire aussi quand CommunityDragon refuse la connexion", async () => {
    alias.known = false;
    alias.load = () => Promise.reject(new Error("ECONNREFUSED"));
    await lock(AHRI);
    expect(lol.patches).toHaveLength(1);
  });
});
