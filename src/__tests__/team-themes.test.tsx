import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TeamThemes } from "@/components/rooms/TeamThemes";
import { roomsClient, type RoomState, type ThemeVote } from "@/features/roomsClient";

const LINES = ["Arcade", "Mecha", "Pool Party", "PROJECT", "Star Guardian"];

/** Cinq gammes a egalite. Moi, Zed, et Kira qui est la cheffe et ne porte pas PROJECT. */
const room = (votes: Record<string, ThemeVote> = {}, over: object = {}) =>
  ({
    id: "room",
    code: "ABCD2345",
    ownerId: "kira",
    members: ["me", "zed", "kira"].map((id) => ({
      id,
      name: id[0].toUpperCase() + id.slice(1),
      isReady: true,
      vote: votes[id],
    })),
    synergy: {
      colors: [],
      skinLines: LINES.map((skinLineName, i) => ({
        type: "skinLine",
        skinLineId: i + 1,
        skinLineName,
        members: skinLineName === "PROJECT" ? ["me", "zed"] : ["zed", "kira", "me"],
      })),
    },
    ...over,
  }) as unknown as RoomState;

const labels = () =>
  screen.getAllByRole("button").map((b) => b.textContent!.replace(/\d of 3.*/, ""));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("un clic vote, un deuxieme retire le vote", () => {
  const vote = vi.spyOn(roomsClient, "voteTheme").mockImplementation(() => {});
  const { rerender } = render(<TeamThemes room={room()} selfId="me" />);
  screen.getByText(/Kira sees the votes and decides/);
  fireEvent.click(screen.getByRole("button", { name: /Mecha/ }));
  expect(vote).toHaveBeenLastCalledWith(expect.objectContaining({ skinLineId: 2 }));

  rerender(<TeamThemes room={room({ me: { skinLineId: 2 } })} selfId="me" />);
  const mine = screen.getByRole("button", { name: /Mecha.*1 vote$/ });
  expect(mine).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(mine);
  expect(vote).toHaveBeenLastCalledWith(undefined);
});

it("le chef voit qui vote pour quoi, et son clic applique", () => {
  const apply = vi.spyOn(roomsClient, "applyTheme").mockImplementation(() => {});
  render(
    <TeamThemes
      room={room({ me: { skinLineId: 5 }, zed: { skinLineId: 5 } })}
      selfId="kira"
    />
  );
  const wanted = screen.getByRole("button", { name: /Star Guardian.*2 votes$/ });
  expect(wanted.title).toBe(
    "Give everyone Star Guardian. Voted by Me and Zed."
  );
  fireEvent.click(wanted);
  expect(apply).toHaveBeenCalledWith(expect.objectContaining({ skinLineId: 5 }));
});

it("garde sous les yeux le theme applique et ceux qu'on demande", () => {
  const { rerender } = render(<TeamThemes room={room()} selfId="me" />);
  // PROJECT, moins partage, est le dernier de la liste.
  expect(labels()).toEqual(["Arcade", "Mecha", "Pool Party", "Star Guardian", "More (1)"]);

  rerender(
    <TeamThemes
      room={room({ zed: { skinLineId: 4 } }, {
        activeSynergy: { type: "skinLine", skinLineId: 5 },
      })}
      selfId="me"
    />
  );
  expect(labels()).toEqual(["Arcade", "Mecha", "Star Guardian", "PROJECT", "More (1)"]);
});
