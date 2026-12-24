import { describe, expect, it, vi } from "vitest";

const LAPTOP = { id: 1, workArea: { x: 0, y: 0, width: 1280, height: 672 } };
const SECOND = { id: 2, workArea: { x: 1280, y: 0, width: 1920, height: 1152 } };

vi.mock("electron", () => ({
  screen: {
    getAllDisplays: () => [LAPTOP, SECOND],
    getDisplayMatching: ({ x }: { x: number }) => (x < 1280 ? LAPTOP : SECOND),
    getCursorScreenPoint: () => ({ x: 0, y: 0 }),
    getDisplayNearestPoint: () => LAPTOP,
  },
}));

import { mainStartBounds } from "../../main/windows/bounds";

describe("mainStartBounds", () => {
  it("reprend la taille et la place laissees par le joueur", () => {
    const mainBounds = { x: 1500, y: 80, width: 1000, height: 640 };
    expect(mainStartBounds({ mainBounds, displayId: 1 })).toEqual(mainBounds);
  });

  it("au premier lancement, tient dans l'ecran", () => {
    expect(mainStartBounds({})).toEqual(LAPTOP.workArea);
    expect(mainStartBounds({ displayId: 2 })).toEqual({
      x: 1600,
      y: 216,
      width: 1280,
      height: 720,
    });
  });

  it.each([
    ["ecran debranche", { x: 5000, y: 80, width: 1000, height: 640 }],
    ["echelle de Windows augmentee", { x: 0, y: 0, width: 1600, height: 900 }],
  ])("repart de la taille moyenne : %s", (_, mainBounds) => {
    expect(mainStartBounds({ mainBounds })).toEqual(LAPTOP.workArea);
  });
});
