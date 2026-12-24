import { describe, expect, it } from "vitest";
import { colorName } from "@/features/utils/colorName";

/** Les couleurs de chroma les plus frequentes du jeu : 95 % des chromas. */
const PALETTE: [string, string][] = [
  ["rgba(211,53,40,0.5)", "Red"], // Ruby
  ["rgba(229,139,165,0.5)", "Pink"], // Rose Quartz
  ["rgba(39,33,28,0.5)", "Black"], // Obsidian
  ["rgba(236,249,248,0.5)", "White"], // Pearl
  ["rgba(45,161,48,0.5)", "Green"], // Emerald
  ["rgba(39,86,206,0.5)", "Blue"], // Sapphire
  ["rgba(255,238,89,0.5)", "Yellow"], // Catseye
  ["rgba(115,191,190,0.5)", "Teal"], // Turquoise
  ["rgba(84,32,155,0.5)", "Purple"], // Tanzanite
  ["rgba(156,104,215,0.5)", "Light purple"], // Amethyst
  ["rgba(223,145,23,0.5)", "Orange"], // Citrine
  ["rgba(106,187,238,0.5)", "Light blue"], // Aquamarine
  ["rgba(182,224,132,0.5)", "Light green"], // Peridot
  ["rgba(222,214,176,0.5)", "Beige"], // Sandstone
  ["rgba(95,67,43,0.5)", "Brown"], // Meteorite
  ["rgba(133,130,127,0.5)", "Grey"], // Granite
];

describe("colorName", () => {
  it.each(PALETTE)("%s -> %s", (rgba, name) => {
    expect(colorName(rgba)).toBe(name);
  });

  it("supporte une valeur inattendue venue d'un autre joueur", () => {
    expect(colorName("")).toBe("Black");
    expect(colorName("rgba(999,0,0,1)")).toBe("Red");
  });
});
