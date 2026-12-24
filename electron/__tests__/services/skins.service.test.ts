import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Faux client LoL, partage entre le mock de `lcuFetch` et les tests.
const lol = vi.hoisted(() => ({
  champion: 0,
  inSession: false,
  selectedSkinId: 0,
  owned: true,
  baseOnly: false,
  skinsDown: false,
  refuse: false,
  chromas: {} as Record<string, number[]>,
  patches: [] as number[],
  skinsAsked: 0,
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
      lol.skinsAsked++;
      if (lol.skinsDown) return notFound;
      const base = lol.champion * 1000;
      return reply(
        [base, base + 1, base + 2].map((id) => ({
          id,
          name: `Skin ${id}`,
          owned: lol.owned && (id === base || !lol.baseOnly),
        }))
      );
    }
    if (url.endsWith("/chromas")) {
      const [skinId] = url.split("/").slice(-2);
      const ids = lol.chromas[skinId] ?? [];
      return reply(ids.map((id) => ({ id, owned: true })));
    }
    // Tout le reste n'existe que pendant la selection.
    if (!lol.inSession) return notFound;
    if (init?.method === "PATCH") {
      if (lol.refuse) return reply({ errorCode: "RPC_ERROR" }, 500);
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
      baseOnly: false,
      skinsDown: false,
      refuse: false,
      chromas: {},
      patches: [],
      skinsAsked: 0,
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

  /** LoL remet le dernier skin porte par ce champion : `remembered`. */
  const lock = async (championId: number, remembered = championId * 1000) => {
    skins.onPhase("ChampSelect");
    Object.assign(lol, {
      inSession: true,
      champion: championId,
      selectedSkinId: remembered,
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

  it("redemande les skins tant que LoL refuse de les donner, puis tire", async () => {
    lol.skinsDown = true;
    await lock(AHRI);
    expect(skins.getSelection().roll).toBe("rolling");
    lol.skinsDown = false;
    await vi.advanceTimersByTimeAsync(TICK);
    expect(lol.patches).toHaveLength(1);
    expect(skins.getSelection().roll).toBe("applied");
  });

  it("tire a nouveau quand le joueur reprend son premier champion", async () => {
    await lock(AHRI);
    lol.baseOnly = true;
    await lock(24);
    expect(lol.patches).toHaveLength(1);
    lol.baseOnly = false;
    await lock(AHRI);
    expect(lol.patches).toHaveLength(2);
  });

  describe("dit ou en est le skin", () => {
    /** Ce que l'ecran affiche, dans l'ordre : etat du tirage et skin montre. */
    const watch = () => {
      const seen: string[] = [];
      skins.on("selection", (s) => {
        const next = `${s.roll} ${s.skinId}`;
        if (seen[seen.length - 1] !== next) seen.push(next);
      });
      return seen;
    };

    it("montre le nouveau skin seulement quand LoL l'a accepte", async () => {
      const seen = watch();
      await lock(AHRI);
      expect(seen).toEqual(["waiting 0", "rolling 0", `applied ${lol.patches[0]}`]);
      await skins.rerollSkin();
      expect(seen.slice(3)).toEqual([
        `rolling ${lol.patches[0]}`,
        `applied ${lol.patches[1]}`,
      ]);
    });

    it("garde le skin de LoL apres un refus, et reessaie le meme", async () => {
      lol.refuse = true;
      const seen = watch();
      await lock(AHRI);
      expect(seen).toEqual(["waiting 0", "rolling 0", "refused 103000"]);
      const { refusedSkinId } = skins.getSelection();
      expect([103001, 103002]).toContain(refusedSkinId);

      // Le message ne s'efface pas tout seul.
      await vi.advanceTimersByTimeAsync(TICK * 2);
      expect(skins.getSelection().roll).toBe("refused");

      lol.refuse = false;
      await skins.applySkin(refusedSkinId);
      expect(skins.getSelection()).toMatchObject({
        roll: "applied",
        skinId: refusedSkinId,
        refusedSkinId: 0,
      });
    });

    it("oublie le refus quand le joueur change de skin dans LoL", async () => {
      lol.refuse = true;
      await lock(AHRI);
      lol.selectedSkinId = 103002;
      await vi.advanceTimersByTimeAsync(TICK);
      expect(skins.getSelection()).toMatchObject({ roll: "applied", skinId: 103002 });
    });

    it("n'a rien a tirer avec le seul skin de base", async () => {
      lol.baseOnly = true;
      await lock(AHRI);
      await skins.rerollSkin();
      expect(skins.getSelection().roll).toBe("nothing-to-roll");
      expect(lol.patches).toEqual([]);
    });

    it("attend le joueur quand le tirage automatique est coupe", async () => {
      skins.setAutoRoll(false);
      await lock(AHRI);
      expect(skins.getSelection().roll).toBe("paused");
      expect(lol.patches).toEqual([]);
      await skins.rerollSkin();
      expect(skins.getSelection().roll).toBe("applied");
    });

    it("ne cherche pas de skins pour un champion cache", async () => {
      await lock(-3);
      expect(skins.getSelection()).toMatchObject({ roll: "hidden", skinId: 0 });
      expect(lol.skinsAsked).toBe(0);
      await lock(AHRI);
      expect(skins.getSelection().roll).toBe("applied");
    });

    it("annonce un skin garde des que le joueur le demande", async () => {
      await lock(AHRI);
      const seen = watch();
      skins.setMatchLock(true);
      await skins.rerollSkin();
      skins.setMatchLock(false);
      expect(seen).toEqual([`kept ${lol.patches[0]}`, `applied ${lol.patches[0]}`]);
      expect(lol.patches).toHaveLength(1);
    });
  });

  describe("respecte les exclusions", () => {
    beforeEach(() => {
      lol.chromas = { 103001: [103011, 103012, 103013], 103002: [103021] };
    });

    it("ne met jamais un skin exclu, ni ses chromas, ni un chroma exclu", async () => {
      skins.setExclusions({ [AHRI]: [103002, 103012] });
      await lock(AHRI);
      for (let i = 0; i < 60; i++) {
        await skins.rerollSkin();
        await skins.rerollChroma();
        await skins.rerollSkinOnly();
      }
      expect(lol.patches.length).toBeGreaterThan(100);
      expect([...new Set(lol.patches)].sort()).toEqual([103001, 103011, 103013]);
    });

    it("change toujours quelque chose, meme avec un seul skin possible", async () => {
      skins.setExclusions({ [AHRI]: [103002, 103012, 103013] });
      await lock(AHRI);
      for (let i = 0; i < 10; i++) await skins.rerollSkin();
      const repeated = lol.patches.filter((id, i) => id === lol.patches[i - 1]);
      expect(repeated).toEqual([]);
    });

    it("met le skin de base quand tout le reste est exclu", async () => {
      skins.setExclusions({ [AHRI]: [103001, 103002] });
      await lock(AHRI, 103002);
      expect(lol.patches).toEqual([103000]);
      expect(skins.getSelection()).toMatchObject({
        roll: "nothing-to-roll",
        skinId: 103000,
        canRerollChroma: false,
      });
    });

    it("n'annonce le skin de base qu'une fois mis", async () => {
      skins.setExclusions({ [AHRI]: [103001, 103002] });
      skins.setAutoRoll(false);
      await lock(AHRI, 103002);
      expect(skins.getSelection().roll).toBe("paused");
      lol.refuse = true;
      await skins.rerollSkin();
      expect(skins.getSelection().roll).toBe("refused");
      lol.refuse = false;
      await skins.rerollSkin();
      expect(skins.getSelection().roll).toBe("nothing-to-roll");
    });

    it("dit aussitot quand il n'y a plus d'autre chroma", async () => {
      skins.setExclusions({ [AHRI]: [103002] });
      await lock(AHRI);
      expect(skins.getSelection().canRerollChroma).toBe(true);

      const seen: boolean[] = [];
      skins.on("selection", (s) => seen.push(s.canRerollChroma));
      const { chromaId } = skins.getSelection();
      const others = [103011, 103012, 103013].filter((id) => id !== chromaId);
      skins.setExclusions({ [AHRI]: [103002, ...others] });
      // Il reste le skin sans chroma, sauf si c'est deja lui.
      expect(seen).toEqual([chromaId !== 0]);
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
