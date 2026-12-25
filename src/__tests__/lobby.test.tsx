import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

// Serveur de rooms et client LoL factices.
const server = vi.hoisted(() => ({
  handlers: {} as Record<string, (payload?: unknown) => void>,
  connected: true,
  emit: vi.fn(),
  on(event: string, cb: (payload?: unknown) => void) {
    server.handlers[event] = cb;
  },
  once: vi.fn(),
  disconnect: vi.fn(),
}));
vi.mock("socket.io-client", () => ({ io: () => server }));

const lol = vi.hoisted(() => ({
  lobby: null as string[] | null,
  onPhase: (() => {}) as (phase: string) => void,
}));
vi.mock("@/features/api", () => ({
  api: {
    getPhase: async () => "None",
    onPhase: (cb: typeof lol.onPhase) => {
      lol.onPhase = cb;
      return () => {};
    },
    getLobbyMembers: async () => lol.lobby,
  },
}));

import { LobbyConnector } from "@/app/LobbyConnector";
import { roomsClient } from "@/features/roomsClient";

const sent = () =>
  server.emit.mock.calls
    .filter(([event]) => event === "lobby-members")
    .map(([, { puuids }]) => puuids);
const phase = (next: string) => act(async () => lol.onPhase(next));
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(async () => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  roomsClient.identify("me", "Me", []);
  render(<LobbyConnector />);
  await wait(0);
});
afterEach(() => {
  cleanup();
  roomsClient.disconnectIdentity();
  vi.useRealTimers();
});

it("suit le salon LoL, et ne le renvoie que s'il change ou si le serveur l'a oublie", async () => {
  // LoL ne repond pas : rien a dire.
  expect(sent()).toEqual([]);

  lol.lobby = ["me", "zed"];
  await phase("Lobby");
  expect(sent()).toEqual([["me", "zed"]]);
  await wait(20_000);
  expect(sent()).toHaveLength(1);

  // Kira arrive : la phase, elle, ne change pas.
  lol.lobby = ["me", "zed", "kira"];
  await wait(5_000);
  expect(sent()).toEqual([["me", "zed"], ["me", "zed", "kira"]]);

  server.handlers["identity-confirmed"]({ onlineFriends: [] });
  expect(sent()).toHaveLength(3);

  // Salon quitte : le serveur doit l'apprendre aussi.
  lol.lobby = [];
  await phase("None");
  expect(sent().pop()).toEqual([]);
});

it("ne lit plus le salon en boucle une fois la selection lancee", async () => {
  lol.lobby = ["me", "zed"];
  await phase("Lobby");
  await phase("ChampSelect");
  lol.lobby = ["me"];
  await wait(20_000);
  expect(sent()).toEqual([["me", "zed"]]);
});
