import { useState } from "react";
import { MemoryRouter } from "react-router-dom";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getIncludeDefault: async () => false,
  getPhase: async () => "None",
  onPhase: () => () => {},
  setExcluded: vi.fn(),
  bulkSetExcluded: vi.fn(),
  clearExclusions: vi.fn(),
}));
vi.mock("@/features/api", () => ({ api }));

const skin = (id: number, name: string) => ({
  id,
  name,
  chromas: [],
  championId: 92,
});
vi.mock("@/features/championLibrary/useChampionLibrary", () => ({
  useChampionSkins: () => ({
    skins: [
      skin(92000, "Riven"),
      skin(92001, "Redeemed Riven"),
      skin(92002, "Crimson Elite Riven"),
    ],
    failed: false,
    retry: () => {},
  }),
}));

import { ChampionDetail } from "@/pages/Library/ChampionDetail";
import { ChampionList } from "@/pages/Library/ChampionList";

const champion = (id: number, name: string, mastery = 0) => ({
  id,
  name,
  alias: name,
  mastery,
  skinCount: 3,
});

afterEach(cleanup);

describe("detail d'un champion", () => {
  /** Le main process, qui garde les choix et les rediffuse. */
  function Detail({ initial }: { initial: number[] }) {
    const [excluded, setExcluded] = useState(initial);
    api.clearExclusions.mockImplementation(() => setExcluded([]));
    api.bulkSetExcluded.mockImplementation((_id, ids) => setExcluded(ids));
    return (
      <MemoryRouter>
        <ChampionDetail champion={champion(92, "Riven")} excluded={excluded} />
      </MemoryRouter>
    );
  }
  const press = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));

  it("compte comme le tirage : sans le skin de base, sauf s'il ne reste que lui", () => {
    render(<Detail initial={[]} />);
    expect(screen.getByText("2 / 3 skins eligible")).toBeVisible();
    expect(screen.getByText("Off by default")).toBeVisible();
    cleanup();

    render(<Detail initial={[92001, 92002]} />);
    expect(screen.getByText("1 / 3 skins eligible")).toBeVisible();
    expect(screen.getByText(/Nothing else to roll/)).toBeVisible();
    expect(screen.queryByText("Off by default")).toBeNull();
  });

  it("rend les choix effaces par Reset", () => {
    render(<Detail initial={[92001]} />);
    press("Reset");
    expect(screen.getByRole("status")).toHaveTextContent("Choices reset");
    expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
    expect(screen.getByText("2 / 3 skins eligible")).toBeVisible();

    press("Undo");
    expect(screen.getByText("1 / 3 skins eligible")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });
});

describe("liste des champions", () => {
  it("se parcourt aux fleches, avec un seul arret de Tab", () => {
    const onSelect = vi.fn();
    render(
      <ChampionList
        champions={[champion(1, "Annie", 9), champion(2, "Lux", 5), champion(3, "Zed")]}
        exclusionsByChampion={{}}
        selectedId={2}
        onSelect={onSelect}
        onOpen={() => {}}
        loading={false}
        failed={false}
        onRefresh={() => {}}
      />
    );
    const list = screen.getByRole("list", { name: "Champions" });
    const rows = [...list.querySelectorAll("button")];
    const tabStops = () =>
      rows.filter((row) => row.tabIndex === 0).map((row) => rows.indexOf(row));
    const press = (key: string) => {
      fireEvent.keyDown(document.activeElement!, { key });
      return rows.findIndex((row) => row === document.activeElement);
    };

    expect(tabStops()).toEqual([1]);
    rows[1].focus();
    expect(press("ArrowDown")).toBe(2);
    expect(press("ArrowDown")).toBe(2);
    expect(press("Home")).toBe(0);
    expect(press("End")).toBe(2);
    expect(press("ArrowUp")).toBe(1);
    expect(press("ArrowUp")).toBe(0);
    expect(tabStops()).toEqual([0]);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
