import { MemoryRouter } from "react-router-dom";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const row = (championId: number, skinId: number) => ({
  championId,
  skinId,
  chromaId: 0,
  timestamp: 1,
});
const api = vi.hoisted(() => ({
  getGlobalRecentHistory: vi.fn(),
  getPhase: async () => "None",
  onPhase: () => () => {},
  openExternal: vi.fn(),
}));
vi.mock("@/features/api", () => ({ api }));

let champions: { id: number; alias: string; name: string }[] = [];
vi.mock("@/features/championLibrary/useChampionLibrary", () => ({
  useOwnedChampions: () => ({ champions }),
}));

const show = async (props: { connected: boolean; autoRoll: boolean }) => {
  // Neuf a chaque fois : le module garde la derniere liste connue.
  vi.resetModules();
  const { default: WaitingScreen } = await import(
    "@/pages/Solo/WaitingScreen"
  );
  await act(async () => {
    render(<WaitingScreen {...props} />, { wrapper: MemoryRouter });
  });
};

afterEach(cleanup);

describe("ecran d'attente", () => {
  it("dit quoi faire et rassure, tant qu'aucune partie n'a ete jouee", async () => {
    api.getGlobalRecentHistory.mockResolvedValue([]);
    await show({ connected: true, autoRoll: true });
    screen.getByText(/after your first game/);
    screen.getByText(/Nothing else to do/);
    fireEvent.click(screen.getByRole("button", { name: "Learn more" }));
    expect(api.openExternal).toHaveBeenCalledWith(
      "https://skinpicker.app/safety"
    );
  });

  it("montre le dernier skin joue, puis celui qu'on choisit", async () => {
    champions = [
      { id: 103, alias: "Ahri", name: "Ahri" },
      { id: 99, alias: "Lux", name: "Lux" },
    ];
    api.getGlobalRecentHistory.mockResolvedValue([
      row(103, 103015),
      row(99, 99007),
      row(5, 5001),
    ]);
    await show({ connected: true, autoRoll: true });
    screen.getByText("Last pick: Ahri");
    expect(screen.queryByText(/Is it safe/)).toBeNull();
    // Champion non possede : pas de vignette.
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Lux" }));
    screen.getByText("Recent pick: Lux");
  });

  it("ne promet pas de tirage quand Auto-roll est coupe", async () => {
    api.getGlobalRecentHistory.mockResolvedValue([row(103, 103015)]);
    await show({ connected: true, autoRoll: false });
    screen.getByText(/Auto-roll is off/);
  });

  it("LoL ferme : ne prend pas un habitue pour un nouveau", async () => {
    champions = [];
    api.getGlobalRecentHistory.mockResolvedValue([row(103, 103015)]);
    await show({ connected: false, autoRoll: true });
    screen.getByText("Skin Picker connects by itself.");
    expect(screen.queryByText(/after your first game/)).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
