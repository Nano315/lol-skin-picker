import { beforeEach, describe, expect, it, vi } from "vitest";

const disk = vi.hoisted(() => ({ cache: null as string | null }));
vi.mock("node:fs", () => {
  const promises = {
    readFile: async () => {
      if (disk.cache === null) throw new Error("ENOENT");
      return disk.cache;
    },
    writeFile: async () => {},
  };
  return { default: { promises }, promises };
});
vi.mock("electron", () => ({ app: { getPath: () => "/fake-userdata" } }));
vi.mock("../../logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

const fetchMock = vi.hoisted(() => vi.fn());
vi.mock("node-fetch", () => ({ default: fetchMock }));

describe("skinLineService quand CommunityDragon est en panne", () => {
  beforeEach(() => vi.resetModules());

  // Le service est un singleton memorise : un module neuf par test.
  const load = async () =>
    (await import("../../services/skinLineService")).skinLineService;

  it("repond avec un cache perime sans attendre le telechargement", async () => {
    const line = { id: 7, name: "Star Guardian" };
    disk.cache = JSON.stringify({
      skinLines: [line],
      skinToLineMap: { 103015: line },
      timestamp: 0,
    });
    fetchMock.mockReturnValue(new Promise(() => {})); // ne repond jamais

    const service = await load();
    await service.initialize();
    expect(fetchMock).toHaveBeenCalled(); // le rafraichissement est bien parti
    expect(service.getSkinLine(103015)).toEqual(line);
  });

  it("n'echoue pas sans cache ni reseau", async () => {
    disk.cache = null;
    fetchMock.mockRejectedValue(new Error("ECONNREFUSED"));

    const service = await load();
    await service.initialize();
    expect(service.getSkinLine(103015)).toBeNull();
  });
});
