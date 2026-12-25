import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("socket.io-client", () => ({
  io: () => ({ on: () => {}, emit: () => {}, disconnect: () => {} }),
}));

const app = vi.hoisted(() => ({
  name: "",
  link: null as string | null,
  onName: (() => {}) as (name: string) => void,
  openPremade: (() => {}) as () => void,
}));
vi.mock("@/features/api", () => {
  const known: Record<string, unknown> = {
    getStatus: async () => "connected",
    getSummonerName: async () => app.name,
    onSummonerName: (cb: typeof app.onName) => {
      app.onName = cb;
      return () => {};
    },
    // Une seule lecture, comme le main process.
    takeJoinCode: async () => {
      const code = app.link;
      app.link = null;
      return code;
    },
    onOpenPremade: (cb: typeof app.openPremade) => {
      app.openPremade = cb;
      return () => {};
    },
    getSkins: async () => [],
    getSelection: async () => ({ championId: 0, skinId: 0, chromaId: 0 }),
  };
  return {
    api: new Proxy(known, {
      get: (all, key: string) =>
        all[key] ?? (key.startsWith("on") ? () => () => {} : async () => null),
    }),
  };
});

import { InvitationHandler } from "@/app/InvitationHandler";
import { ToastContext } from "@/features/hooks/useToast";
import { presenceStore } from "@/features/presence/presenceStore";
import { roomsClient } from "@/features/roomsClient";
import { PremadePage } from "@/pages/Premade/Premade";

/** Demandes recues par le serveur : ["join", code] ou ["create"]. */
const requests: string[][] = [];

const start = () =>
  act(async () => {
    render(
      <MemoryRouter>
        <ToastContext.Provider value={{ showToast: () => {} }}>
          <InvitationHandler />
          <Routes>
            <Route path="/" element={<p>Solo</p>} />
            <Route path="/premade" element={<PremadePage />} />
          </Routes>
        </ToastContext.Provider>
      </MemoryRouter>
    );
  });
const clickLink = (code: string) =>
  act(async () => {
    app.link = code;
    app.openPremade();
  });
const press = (name: string | RegExp) =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });

beforeEach(() => {
  requests.length = 0;
  vi.spyOn(window, "fetch").mockImplementation(async (url, init) => {
    const { code } = JSON.parse(String(init?.body));
    requests.push(String(url).endsWith("/join") ? ["join", code] : ["create"]);
    return {
      ok: true,
      json: async () => ({
        roomId: "room",
        memberId: "me",
        memberToken: "token",
        room: {
          id: "room",
          code: code ?? "NEWR2345",
          ownerId: "me",
          members: [{ id: "me", name: "Nano", championId: 0 }],
        },
      }),
    } as Response;
  });
});
afterEach(() => {
  cleanup();
  roomsClient.leaveRoom();
  presenceStore.clear();
  vi.restoreAllMocks();
});

it("lien d'invitation : attend le pseudo, puis rejoint la room tout seul", async () => {
  app.link = "H3KSCK8Q";
  await start();
  screen.getByText(/You join your friend's room as soon as/);
  expect(requests).toEqual([]);

  app.name = "Nano";
  await act(async () => app.onName("Nano"));
  expect(requests).toEqual([["join", "H3KSCK8Q"]]);
  screen.getByRole("heading", { name: "Room H3KSCK8Q" });

  // Le meme lien, deja dedans : rien a demander.
  await clickLink("H3KSCK8Q");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(requests).toHaveLength(1);
});

it("lien d'invitation : ne quitte pas une autre room sans demander", async () => {
  await start();
  await clickLink("H3KSCK8Q");
  await clickLink("ABCD2345");
  expect(requests).toEqual([["join", "H3KSCK8Q"]]);
  await press("Stay");
  expect(requests).toHaveLength(1);

  await clickLink("ABCD2345");
  await press("Leave and join");
  expect(requests).toEqual([
    ["join", "H3KSCK8Q"],
    ["join", "ABCD2345"],
  ]);
  screen.getByRole("heading", { name: "Room ABCD2345" });
});

it("propose la room a tout le salon LoL en un clic, une seule fois", async () => {
  const invite = vi
    .spyOn(roomsClient, "sendRoomInvite")
    .mockImplementation(() => {});
  presenceStore.setLobbyMates([
    { puuid: "zed", summonerName: "Zed" },
    { puuid: "kira", summonerName: "Kira" },
  ]);
  await start();
  await act(async () => app.openPremade());
  screen.getByText("Zed and Kira can join you in one click, without a code.");

  await press("Create room and invite them");
  expect(requests).toEqual([["create"]]);
  expect(invite.mock.calls).toEqual([
    ["zed", "NEWR2345"],
    ["kira", "NEWR2345"],
  ]);
  expect(screen.queryByRole("button", { name: /Invite your lobby/ })).toBeNull();

  // Un troisieme joueur entre dans le salon : lui seul reste a inviter.
  act(() =>
    presenceStore.setLobbyMates([
      { puuid: "zed", summonerName: "Zed" },
      { puuid: "lux", summonerName: "Lux" },
    ])
  );
  await press("Invite your lobby (1)");
  expect(invite).toHaveBeenLastCalledWith("lux", "NEWR2345");
});
