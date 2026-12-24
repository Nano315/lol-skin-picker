import type { OwnedSkin, Selection } from "@/features/types";

/**
 * Ou en est le skin, et quoi faire ensuite. `shortcut` : la touche qui relance
 * dans cette fenetre, ou null si aucune ne marche.
 */
export function rollSentence(
  selection: Selection,
  skins: OwnedSkin[],
  shortcut: string | null
): string {
  const champion = selection.championName || "this champion";

  switch (selection.roll) {
    case "waiting":
      if (selection.autoRoll !== false)
        return "Lock in a champion. We'll roll a skin for you.";
      return shortcut
        ? `Lock in a champion, then press ${shortcut} to roll.`
        : "Lock in a champion, then hit Reroll.";
    // Pas "We'll roll once it's revealed" : LoL ne le revele souvent qu'en jeu.
    case "hidden":
      return "Your champion is still hidden. We can't roll a skin until it's revealed.";
    case "rolling":
      return "Rolling…";
    case "applied":
      return "Applied in League";
    case "nothing-to-roll":
      if (!skins.length)
        return `You don't own a skin for ${champion}. Nothing to roll.`;
      return skins.some((s) => s.id % 1000 !== 0)
        ? `Everything else for ${champion} is excluded, so you get the base skin.`
        : `You only own the base skin for ${champion}. Nothing to roll.`;
    case "refused": {
      const current = skins.find((s) => s.id === selection.skinId);
      if (!current) return "League refused the change.";
      const name =
        current.id % 1000 !== 0
          ? current.name
          : `${selection.championName ? `${champion}'s` : "the"} base skin`;
      return `League refused the change. You still have ${name}.`;
    }
    case "paused":
      return shortcut
        ? `Auto-roll is off. Press ${shortcut} to roll.`
        : "Auto-roll is off. Hit Reroll for a skin.";
    case "kept":
      // Le verrou survit a une selection annulee : il faut dire pourquoi rien
      // ne sera tire.
      return selection.championId
        ? "Skin kept for this game."
        : "“Keep this skin” is still on. Unlock it to get a roll.";
    default:
      return "";
  }
}
