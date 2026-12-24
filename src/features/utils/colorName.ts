/** Couleur pleine : la room transmet celle du halo, a moitie transparente. */
export const solidColor = (color: string) => `rgb(from ${color} r g b / 1)`;

/** Bornes hautes de teinte, en degres. */
const HUES: [number, string][] = [
  [16, "Red"],
  [40, "Orange"],
  [70, "Yellow"],
  [160, "Green"],
  [190, "Teal"],
  [255, "Blue"],
  [300, "Purple"],
  [345, "Pink"],
  [360, "Red"],
];

/**
 * Nom courant d'une couleur de chroma : "rgba(211,53,40,0.5)" -> "Red".
 * Seuils cales sur la palette reelle du jeu, ou ses 16 couleurs les plus
 * frequentes doivent rester distinctes (cf. colorName.test.ts).
 */
export function colorName(color: string): string {
  const [r = 0, g = 0, b = 0] = (color.match(/\d+/g) ?? []).map(Number);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const spread = max - min;
  const light = (max + min) / 510;

  if (max < 50) return "Black";
  if (spread < 30) return light > 0.85 ? "White" : "Grey";

  const sector =
    max === r
      ? ((g - b) / spread + 6) % 6
      : max === g
        ? (b - r) / spread + 2
        : (r - g) / spread + 4;
  const hue = 60 * sector;

  if (hue >= 16 && hue < 70 && light > 0.6 && spread < 90) return "Beige";
  if (hue < 45 && light < 0.4 && spread < 125) return "Brown";

  const name = HUES.find(([limit]) => hue < limit)?.[1] ?? "Red";
  return light > 0.6 && ["Green", "Blue", "Purple"].includes(name)
    ? `Light ${name.toLowerCase()}`
    : name;
}
