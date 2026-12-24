import { screen } from "electron";
import type { Settings, WindowBounds } from "../settings";

/** Taille de la fenetre principale tant que le joueur n'en a pas choisi une. */
const DEFAULT_WIDTH = 1280;
const DEFAULT_HEIGHT = 720;

/** Windows compte ses bords invisibles dans la fenetre : 8 px de chaque cote. */
const INVISIBLE_BORDERS = 16;

/**
 * Une position persistee peut pointer vers un ecran debranche depuis, ou vers
 * une zone devenue hors champ. Sans ce controle la fenetre se rouvrirait
 * invisible, sans moyen de la recuperer autrement qu'en editant settings.json.
 */
export function isReachable(bounds: WindowBounds): boolean {
  return screen.getAllDisplays().some(({ workArea }) => {
    const overlapX =
      Math.min(bounds.x + bounds.width, workArea.x + workArea.width) -
      Math.max(bounds.x, workArea.x);
    const overlapY =
      Math.min(bounds.y + bounds.height, workArea.y + workArea.height) -
      Math.max(bounds.y, workArea.y);
    // Il faut qu'une portion attrapable a la souris reste visible, pas juste
    // un pixel de coin.
    return overlapX >= 80 && overlapY >= 40;
  });
}

/**
 * Taille et place de depart de la fenetre principale : celles que le joueur a
 * laissees, si elles tiennent encore sur un ecran (debranche, change d'echelle).
 * Sinon une taille moyenne, au centre.
 */
export function mainStartBounds({
  mainBounds,
  displayId,
}: Settings): WindowBounds {
  if (mainBounds && isReachable(mainBounds)) {
    const { workArea } = screen.getDisplayMatching(mainBounds);
    if (
      mainBounds.width <= workArea.width + INVISIBLE_BORDERS &&
      mainBounds.height <= workArea.height + INVISIBLE_BORDERS
    ) {
      return mainBounds;
    }
  }

  const { workArea } =
    screen.getAllDisplays().find((d) => d.id === displayId) ??
    screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const width = Math.min(DEFAULT_WIDTH, workArea.width);
  const height = Math.min(DEFAULT_HEIGHT, workArea.height);
  return {
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
    width,
    height,
  };
}
