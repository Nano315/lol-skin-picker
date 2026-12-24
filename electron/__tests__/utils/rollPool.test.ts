import { describe, expect, it } from "vitest";
import { rollPool } from "../../utils/rollPool";

const skin = (id: number, ...chromas: number[]) => ({
  id,
  chromas: chromas.map((c) => ({ id: c })),
});
/** Riven : le skin de base et deux skins, dont un a deux chromas. */
const RIVEN = [skin(92000), skin(92001, 92011, 92012), skin(92002)];

const ids = (excluded: number[], includeDefault = false, skins = RIVEN) =>
  rollPool(skins, excluded, includeDefault).flatMap((s) => [
    s.id,
    ...s.chromas.map((c) => c.id),
  ]);

describe("rollPool", () => {
  it("ecarte le skin de base, sauf si le joueur le veut", () => {
    expect(ids([])).toEqual([92001, 92011, 92012, 92002]);
    expect(ids([], true)).toEqual([92000, 92001, 92011, 92012, 92002]);
  });

  it("retire les chromas exclus, et tous ceux d'un skin exclu", () => {
    expect(ids([92012])).toEqual([92001, 92011, 92002]);
    expect(ids([92001])).toEqual([92002]);
  });

  it("donne le skin de base quand tout le reste est exclu", () => {
    expect(ids([92001, 92002])).toEqual([92000]);
    expect(ids([92000, 92001, 92002])).toEqual([92000]);
    expect(ids([92000, 92001, 92002], true)).toEqual([92000]);
  });

  it("n'invente rien quand le joueur n'a pas le skin de base", () => {
    expect(ids([], false, [])).toEqual([]);
    expect(ids([92001], false, [skin(92001, 92011)])).toEqual([]);
  });
});
