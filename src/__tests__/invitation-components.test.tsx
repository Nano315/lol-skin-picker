// src/__tests__/invitation-components.test.tsx
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

vi.mock("@/features/api", () => ({
  api: {
    getStatus: async () => "connected",
    onStatus: () => () => {},
    getSummonerIcon: async () => null,
    onSummonerIcon: () => () => {},
    getSummonerName: async () => "Nano",
    onSummonerName: () => () => {},
  },
}));

import { InvitationCard } from "../components/social/InvitationCard";
import { FriendCard } from "../components/social/FriendCard";
import { ToastContext } from "../features/hooks/useToast";
import { useReceivedInvites } from "../features/hooks/useInvitations";
import {
  inviteAnswer,
  invitationStore,
  type Invitation,
} from "../features/invitations/invitationStore";
import { roomsClient } from "../features/roomsClient";

const showToast = vi.fn();

const invitation: Invitation = {
  fromPuuid: "puuid-kira",
  fromName: "Kira",
  roomCode: "ABCD1234",
  receivedAt: 1,
};
const KIRA = { puuid: "puuid-kira", summonerName: "Kira" };
const ZED = { puuid: "puuid-zed", summonerName: "Zed" };

/** Le store est un singleton : chaque test repart de rien. */
const reset = () => {
  for (const i of invitationStore.getInvitations())
    invitationStore.removeInvitation(i.fromPuuid);
  invitationStore.forgetSent(invitationStore.getSent().map((i) => i.name));
};

afterEach(() => {
  cleanup();
  reset();
  vi.restoreAllMocks();
  showToast.mockClear();
});

function Page() {
  const { pathname } = useLocation();
  return (
    <>
      <p>page {pathname}</p>
      {useReceivedInvites().map((i) => (
        <InvitationCard key={i.fromPuuid} invitation={i} />
      ))}
    </>
  );
}

const show = async () => {
  invitationStore.addInvitation(invitation);
  await act(async () => {
    render(
      <MemoryRouter>
        <ToastContext.Provider value={{ showToast }}>
          <Page />
        </ToastContext.Provider>
      </MemoryRouter>
    );
  });
};
const press = (name: string) =>
  act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });

describe("InvitationCard", () => {
  it("rejoint la room et ouvre la page Premade", async () => {
    const joinRoom = vi
      .spyOn(roomsClient, "joinRoom")
      .mockResolvedValue({} as never);
    vi.spyOn(roomsClient, "connect").mockImplementation(() => {});
    await show();
    expect(screen.getByText("Kira invites you to their room")).toBeVisible();

    await press("Join");
    expect(joinRoom).toHaveBeenCalledWith("ABCD1234", "Nano");
    expect(screen.getByText("page /premade")).toBeInTheDocument();
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: "You joined Kira's room" })
    );
  });

  it("dit non a l'ami quand on refuse", async () => {
    const decline = vi.spyOn(roomsClient, "declineRoomInvite");
    await show();
    await press("Decline");
    expect(decline).toHaveBeenCalledWith("puuid-kira");
    expect(screen.queryByText("Kira invites you to their room")).toBeNull();
  });

  it("annonce qu'on va quitter sa room", async () => {
    vi.spyOn(roomsClient, "isJoined").mockReturnValue(true);
    await show();
    expect(screen.getByText("Leave your room and join Kira's?")).toBeVisible();
    expect(screen.getByRole("button", { name: "Leave and join" })).toBeEnabled();
  });

  it.each([
    ["ROOM_NOT_FOUND", "This room is closed. Create a new one.", 0],
    ["ROOM_FULL", "This room is full (5 players).", 1],
  ])("ne garde que ce qui peut encore marcher (%s)", async (code, message, kept) => {
    vi.spyOn(roomsClient, "joinRoom").mockRejectedValue({ code, message: "" });
    await show();
    await press("Join");
    expect(showToast).toHaveBeenCalledWith({ type: "error", message });
    expect(invitationStore.getInvitations()).toHaveLength(kept);
  });
});

describe("invitationStore", () => {
  const from = (id: number) => ({ ...invitation, fromPuuid: `puuid-${id}` });

  it("la derniere invitation d'un ami remplace la precedente", () => {
    invitationStore.addInvitation(invitation);
    invitationStore.addInvitation({ ...invitation, roomCode: "XYZ78901" });
    expect(invitationStore.getInvitations().map((i) => i.roomCode)).toEqual([
      "XYZ78901",
    ]);
  });

  it("un flood ne chasse pas les invitations deja la", () => {
    for (let id = 1; id <= 8; id++) invitationStore.addInvitation(from(id));
    expect(invitationStore.getInvitations().map((i) => i.fromPuuid)).toEqual(
      [1, 2, 3, 4, 5].map((id) => `puuid-${id}`)
    );
  });

  it("oublie les invitations d'une room fermee, et ne previent que si ca change", () => {
    const listener = vi.fn();
    const unsubscribe = invitationStore.subscribe(listener);
    invitationStore.addInvitation(invitation);
    invitationStore.removeRoom("AUTRE000");
    expect(listener).toHaveBeenCalledTimes(1);

    invitationStore.removeRoom("ABCD1234");
    expect(invitationStore.getInvitations()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribe();
  });
});

describe("invitation envoyee", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
  });

  const answers = () =>
    Object.fromEntries(
      invitationStore.getSent().map((i) => [i.name, inviteAnswer(i)])
    );

  it("un refus du serveur va au plus ancien envoi sans reponse", () => {
    invitationStore.addSent(KIRA, "ABCD1234");
    invitationStore.addSent(ZED, "ABCD1234");
    invitationStore.failSent("friend_offline");
    invitationStore.updateSent(ZED.puuid, { status: "sent" });
    expect(answers()).toEqual({
      Kira: "Skin Picker isn't open on their side.",
      Zed: "No answer yet",
    });
  });

  it("sans reponse du serveur, elle finit par echouer", () => {
    invitationStore.addSent(KIRA, "ABCD1234");
    invitationStore.addSent(ZED, "ABCD1234");
    invitationStore.updateSent(ZED.puuid, { status: "sent" });
    vi.advanceTimersByTime(11_000);
    expect(answers()).toEqual({
      Kira: "The rooms server isn't answering. Try again in a moment.",
      Zed: "No answer yet",
    });
  });

  it("la carte de l'ami dit ou en est l'invitation", async () => {
    vi.spyOn(roomsClient, "sendRoomInvite").mockImplementation(() => {});
    render(<FriendCard friend={KIRA} roomCode="ABCD1234" />);
    await press("Invite");
    expect(screen.getByRole("button", { name: "Sending" })).toBeDisabled();

    act(() => invitationStore.updateSent(KIRA.puuid, { status: "sent" }));
    expect(screen.getByRole("button", { name: "Sent" })).toBeDisabled();
    expect(screen.getByText("No answer yet")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(11_000);
    });
    expect(screen.getByRole("button", { name: "Invite again" })).toBeEnabled();

    act(() => invitationStore.updateSent(KIRA.puuid, { status: "declined" }));
    expect(screen.getByText("Declined")).toBeInTheDocument();
  });
});
