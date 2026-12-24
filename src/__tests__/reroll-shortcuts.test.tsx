import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rerollSkin = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/features/api", () => ({
  api: { rerollSkin, rerollSkinOnly: vi.fn(), rerollChroma: vi.fn() },
}));

import RerollActions from "@/components/controls/RerollActions";
import type { RollState } from "@/features/types";

function setup(extra?: React.ReactNode, roll: RollState = "applied") {
  render(
    <>
      <button>Auto-roll</button>
      <a href="#/">Solo</a>
      {extra}
      <RerollActions
        phase="ChampSelect"
        status="connected"
        selection={{
          championId: 103,
          championAlias: "Ahri",
          championName: "Ahri",
          skinId: 103001,
          chromaId: 0,
          locked: true,
          roll,
        }}
        skins={[]}
        onChanged={() => {}}
      />
    </>
  );
}

/** Presse Espace sur `target`. Renvoie true si la page garde la touche pour elle. */
const pressSpace = (target: Element) =>
  !fireEvent.keyDown(target, { key: " ", code: "Space" });

describe("Espace pendant la selection", () => {
  beforeEach(() => rerollSkin.mockClear());
  afterEach(cleanup);

  it("relance quand rien n'est selectionne", async () => {
    setup();
    expect(pressSpace(document.body)).toBe(true);
    await waitFor(() => expect(rerollSkin).toHaveBeenCalledTimes(1));
  });

  it.each(["button", "link"] as const)(
    "laisse la touche a un element atteint avec Tab (%s)",
    (role) => {
      setup();
      fireEvent.keyDown(document.body, { key: "Tab" });
      const name = role === "button" ? "Auto-roll" : "Solo";
      expect(pressSpace(screen.getByRole(role, { name }))).toBe(false);
      expect(rerollSkin).not.toHaveBeenCalled();
    }
  );

  it("relance apres un clic souris, meme si le bouton garde le focus", async () => {
    setup();
    fireEvent.keyDown(document.body, { key: "Tab" });
    const button = screen.getByRole("button", { name: "Auto-roll" });
    fireEvent.pointerDown(button);
    expect(pressSpace(button)).toBe(true);
    await waitFor(() => expect(rerollSkin).toHaveBeenCalledTimes(1));
  });

  it.each(["waiting", "hidden", "rolling", "nothing-to-roll", "kept"] as const)(
    "ne relance pas quand il n'y a rien a relancer (%s)",
    (roll) => {
      setup(undefined, roll);
      const lock = screen.getByRole("button", { name: "Keep this skin" });
      fireEvent.pointerDown(lock);
      // La touche ne doit pas non plus rappuyer sur le bouton clique.
      expect(pressSpace(lock)).toBe(true);
      expect(rerollSkin).not.toHaveBeenCalled();
      expect(
        screen.getByRole("button", { name: "Reroll skin and chroma" })
      ).toBeDisabled();
    }
  );

  it("ne fait rien derriere une fenetre modale", () => {
    setup(<div role="dialog" aria-modal="true" />);
    expect(pressSpace(document.body)).toBe(false);
    expect(rerollSkin).not.toHaveBeenCalled();
  });
});
