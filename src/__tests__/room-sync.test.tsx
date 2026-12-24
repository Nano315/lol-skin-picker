import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OwnedSkin, Selection } from "@/features/types";

// Serveur de rooms et client LoL factices, pilotes par les tests.
const server = vi.hoisted(() => ({
  handlers: {} as Record<string, (payload?: unknown) => void>,
  connected: false,
  emit: vi.fn(),
  on(event: string, cb: (payload?: unknown) => void) {
    server.handlers[event] = cb;
  },
  disconnect: vi.fn(),
}));
vi.mock("socket.io-client", () => ({ io: () => server }));

type Exclusions = Record<number, number[]>;
const lol = vi.hoisted(() => ({
  skins: [] as OwnedSkin[],
  exclusions: Promise.resolve({} as Exclusions),
  onExclusions: (() => {}) as (all: Exclusions) => void,
  selection: {} as Selection,
  onSelection: new Set<(s: Selection) => void>(),
  applySkinId: vi.fn(async () => {}),
}));
vi.mock("@/features/api", () => ({
  api: {
    getStatus: async () => "connected",
    onStatus: () => () => {},
    getSummonerIcon: async () => null,
    onSummonerIcon: () => () => {},
    getSkins: async () => lol.skins,
    onSkins: () => () => {},
    getAllExclusions: () => lol.exclusions,
    onExclusions: (cb: typeof lol.onExclusions) => {
      lol.onExclusions = cb;
      return () => {};
    },
    getSelection: async () => lol.selection,
    onSelection: (cb: (s: Selection) => void) => {
      lol.onSelection.add(cb);
      return () => lol.onSelection.delete(cb);
    },
    applySkinId: lol.applySkinId,
  },
}));

import { OwnedOptionsConnector } from "@/app/OwnedOptionsConnector";
import { RoomSyncConnector } from "@/app/RoomSyncConnector";
import { ToastContext } from "@/features/hooks/useToast";
import { roomsClient } from "@/features/roomsClient";

const AHRI = 103;
const NOTHING = { championId: 0, skinId: 0, chromaId: 0 } as Selection;
const showToast = vi.fn();

/** Etat de la room vu du serveur : Kira en est proprietaire, sauf avis contraire. */
const roomState = (me: object = {}, room: object = {}) => ({
  id: "room",
  code: "ABCD1234",
  ownerId: "kira",
  members: [
    { id: "kira", name: "Kira" },
    { id: "me", name: "Me", championId: 0, isReady: false, ...me },
  ],
  ...room,
});

const sent = (event: string) =>
  server.emit.mock.calls.filter(([e]) => e === event).map(([, data]) => data);
const receive = (event: string, payload?: unknown) =>
  act(async () => server.handlers[event](payload));
/** Laisse passer le delai de calcul des skins, et tout ce qui en depend. */
const settle = () => act(() => vi.advanceTimersByTimeAsync(500));
const select = async (change: Partial<Selection>) => {
  lol.selection = {
    championId: AHRI,
    championAlias: "Ahri",
    championName: "Ahri",
    skinId: 0,
    chromaId: 0,
    locked: true,
    ...change,
  };
  await act(async () => lol.onSelection.forEach((cb) => cb(lol.selection)));
  await settle();
};
const connect = async () => {
  server.connected = true;
  await receive("connect");
};

describe("synchro de la room, hors de la page Premade", () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    server.connected = false;
    lol.skins = [];
    lol.exclusions = Promise.resolve({});
    lol.selection = NOTHING;
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        roomId: "room",
        memberId: "me",
        memberToken: "token",
        room: roomState(),
      }),
    } as Response);
    render(
      <ToastContext.Provider value={{ showToast }}>
        <RoomSyncConnector />
        <OwnedOptionsConnector />
      </ToastContext.Provider>
    );
    await settle();
  });

  afterEach(() => {
    cleanup();
    roomsClient.leaveRoom();
    vi.useRealTimers();
  });

  const join = async () => {
    await act(async () => {
      await roomsClient.joinRoom("ABCD1234", "Me");
      roomsClient.connect();
    });
    await settle();
  };

  it("envoie la selection et le verrou a chaque connexion, apres join-room", async () => {
    await select({ skinId: 103001 });
    await join();
    roomsClient.setSkinLock(true);
    expect(server.emit).not.toHaveBeenCalled();

    for (let connection = 1; connection <= 2; connection++) {
      server.emit.mockClear();
      await connect();
      expect(server.emit.mock.calls.map(([event]) => event)).toEqual([
        "join-room",
        "update-selection",
        "set-skin-lock",
      ]);
      expect(sent("update-selection")[0]).toMatchObject({
        memberToken: "token",
        championId: AHRI,
        skinId: 103001,
      });
    }
  });

  it("n'annonce pas le champion de la partie precedente en entrant dans une room", async () => {
    await select({ skinId: 103001, skinsLoaded: true });
    // La partie est finie : l'app l'a oublie sans le redire a l'ecran.
    lol.selection = NOTHING;
    await join();
    await connect();
    await receive("room-state", roomState());

    expect(sent("update-selection")).toEqual([
      expect.objectContaining({ championId: 0 }),
    ]);
    expect(sent("owned-options")).toEqual([]);
  });

  it("n'envoie pas l'id negatif d'un champion encore cache, que le serveur refuse", async () => {
    await join();
    await connect();
    server.emit.mockClear();
    await select({ championId: -3, championAlias: "" });
    expect(sent("update-selection")).toEqual([
      expect.objectContaining({ championId: 0 }),
    ]);
  });

  it("repond « aucun skin » au lieu de laisser l'equipe attendre", async () => {
    await join();
    await connect();
    await select({ skinsLoaded: false });
    expect(sent("owned-options")).toEqual([]);

    await select({ skinsLoaded: true });
    expect(sent("owned-options")).toEqual([
      expect.objectContaining({ championId: AHRI, options: [] }),
    ]);
  });

  it("ne propose jamais a l'equipe ce que le joueur a exclu", async () => {
    // Relance avec des skins, et des exclusions encore en route.
    cleanup();
    lol.skins = [
      { id: 103000, name: "", championId: AHRI, chromas: [] },
      {
        id: 103001,
        name: "",
        championId: AHRI,
        chromas: [
          { id: 103011, name: "" },
          { id: 103012, name: "" },
        ],
      },
      {
        id: 103002,
        name: "",
        championId: AHRI,
        chromas: [{ id: 103021, name: "" }],
      },
    ];
    let read: typeof lol.onExclusions = () => {};
    lol.exclusions = new Promise((resolve) => (read = resolve));
    Object.assign(window.lcu, {
      getChromaColor: async () => null,
      getSkinLine: async () => null,
    });
    const offered = () =>
      sent("owned-options")
        .pop()
        ?.options.map(
          (o: { skinId: number; chromaId: number }) => o.chromaId || o.skinId
        );

    render(<OwnedOptionsConnector />);
    await join();
    await connect();
    await select({ skinsLoaded: true });
    expect(sent("owned-options")).toEqual([]);

    await act(async () => read({ [AHRI]: [103002, 103012] }));
    await settle();
    expect(offered()).toEqual([103000, 103001, 103011]);

    act(() => lol.onExclusions({ [AHRI]: [103001, 103002] }));
    await settle();
    expect(offered()).toEqual([103000]);
  });

  it("renvoie sa reponse tant que le serveur l'attend pour ce champion", async () => {
    await join();
    await select({ skinsLoaded: true });
    await connect();
    expect(sent("owned-options")).toHaveLength(0);

    await receive("room-state", roomState({ championId: AHRI }));
    expect(sent("owned-options")).toHaveLength(1);

    await receive("room-state", roomState({ championId: AHRI, isReady: true }));
    await receive("room-state", roomState({ championId: 1 }));
    expect(sent("owned-options")).toHaveLength(1);
  });

  it("applique une combinaison une seule fois, et jamais un skin vide", async () => {
    await join();
    await connect();
    const combo = (pick: object) =>
      receive("group-apply-combo", {
        type: "sameColor",
        picks: [
          { memberId: "kira", skinId: 1001, chromaId: 0 },
          { memberId: "me", ...pick },
        ],
      });

    await combo({ skinId: 103001, chromaId: 103005 });
    expect(lol.applySkinId.mock.calls).toEqual([[103005]]);
    expect(showToast).toHaveBeenCalledTimes(1);

    await combo({ skinId: 0, chromaId: 0 });
    expect(lol.applySkinId).toHaveBeenCalledTimes(1);

    // Page ouverte, elle l'ecrit deja : pas de toast en plus.
    showToast.mockClear();
    window.location.hash = "#/premade";
    await combo({ skinId: 103001, chromaId: 103005 });
    expect(lol.applySkinId).toHaveBeenCalledTimes(2);
    expect(showToast).not.toHaveBeenCalled();
    window.location.hash = "";
  });

  it("rejoint d'abord la nouvelle room, puis quitte l'ancienne", async () => {
    await select({ skinId: 103001 });
    await join();
    roomsClient.setSkinLock(true);
    await connect();
    server.emit.mockClear();

    // Refusee : le joueur reste ou il est.
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ code: "ROOM_FULL", error: "Room is full" }),
    } as Response);
    await expect(roomsClient.joinRoom("PLEINE00", "Me")).rejects.toMatchObject({
      code: "ROOM_FULL",
    });
    expect(server.emit).not.toHaveBeenCalled();
    expect(roomsClient.getCurrentRoom()?.id).toBe("room");

    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        roomId: "autre",
        memberId: "moi",
        memberToken: "jeton",
        room: { ...roomState(), id: "autre" },
      }),
    } as Response);
    await join();
    expect(sent("leave-room")).toEqual([
      expect.objectContaining({ roomId: "room", memberToken: "token" }),
    ]);
    expect(server.disconnect).toHaveBeenCalledTimes(1);

    // Le skin et le verrou suivent le joueur.
    server.emit.mockClear();
    await connect();
    for (const event of ["join-room", "update-selection", "set-skin-lock"])
      expect(sent(event)).toEqual([
        expect.objectContaining({ roomId: "autre", memberToken: "jeton" }),
      ]);
  });

  it("previent le joueur quand la room devient la sienne", async () => {
    await join();
    await connect();
    await receive("room-state", roomState());
    expect(showToast).not.toHaveBeenCalled();

    await receive(
      "room-state",
      roomState({}, { ownerId: "me", members: [{ id: "me", name: "Me" }] })
    );
    expect(showToast.mock.calls).toEqual([
      [{ type: "info", message: "Kira left. You're the room owner now." }],
    ]);
  });
});
