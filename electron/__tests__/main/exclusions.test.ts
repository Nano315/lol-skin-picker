import { beforeEach, expect, it, vi } from "vitest";

/** Faux disque : une ecriture vide le fichier, puis le remplit plus tard. */
const disk = vi.hoisted(() => ({ content: "", open: 0, overlap: false }));
vi.mock("node:fs", () => {
  const promises = {
    readFile: async () => disk.content,
    writeFile: async (_path: string, data: string) => {
      disk.overlap ||= disk.open > 0;
      disk.open++;
      disk.content = "";
      await new Promise((resolve) => setTimeout(resolve, 1));
      disk.content = data;
      disk.open--;
    },
  };
  return { default: { promises }, promises };
});
vi.mock("electron", () => ({ app: { getPath: () => "/fake-userdata" } }));
vi.mock("../../logger", () => ({ logger: { info: vi.fn() } }));

import {
  _resetCacheForTests,
  bulkSetExcluded,
  getAllExclusions,
  onExclusionsChange,
  setExcluded,
} from "../../main/exclusions";

const AHRI = 103;

beforeEach(() => {
  _resetCacheForTests();
  Object.assign(disk, {
    content: JSON.stringify({ exclusions: {}, migrated: true }),
    open: 0,
    overlap: false,
  });
});

it("garde tous les choix, meme faits d'un seul coup", async () => {
  await getAllExclusions();
  await Promise.all([
    setExcluded(AHRI, 103001, true),
    bulkSetExcluded(AHRI, [103011, 103012], true),
    setExcluded(AHRI, 103011, false),
  ]);
  expect(disk.overlap).toBe(false);

  _resetCacheForTests();
  expect(await getAllExclusions()).toEqual({ [AHRI]: [103001, 103012] });
});

it("previent a chaque changement, sans attendre le disque", async () => {
  await getAllExclusions();
  const seen: unknown[] = [];
  const off = onExclusionsChange((all) => seen.push(structuredClone(all)));
  const saved = setExcluded(AHRI, 103001, true);
  await Promise.resolve();
  expect(seen).toEqual([{ [AHRI]: [103001] }]);
  off();
  await saved;
});
