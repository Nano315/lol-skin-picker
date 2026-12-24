import { describe, expect, it } from "vitest";

const SOURCES = import.meta.glob<string>(["../**/*.tsx", "!../__tests__/**"], {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Chaque ecart avec son fichier : l'echec dit quoi corriger. */
const found = (pattern: RegExp) =>
  Object.entries(SOURCES).flatMap(([file, code]) =>
    [...code.matchAll(pattern)].map(([hit]) => `${file}: ${hit}`)
  );

// Les valeurs permises sont dans tailwind.config.ts. Tailwind ignore les autres
// sans rien dire : le texte ou le bloc garderait la taille de son parent.
describe("design system", () => {
  it("n'utilise que les 5 tailles de texte", () => {
    expect(found(/\btext-(?:\[\d[^\]]*\]|lg\b|[24-9]xl\b)/g)).toEqual([]);
  });

  it("n'utilise que les 3 arrondis", () => {
    expect(
      found(/\brounded(?:-[trbl]{1,2})?-(?!(?:lg|2xl|full)\b)[\w[\]]+/g)
    ).toEqual([]);
  });

  it("ne code aucune couleur en dur dans les composants", () => {
    expect(
      found(
        /#[\da-f]{3,8}\b|\brgba?\(|-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/gi
      )
    ).toEqual([]);
  });

  it("n'a qu'une structure de fenetre modale", () => {
    expect(found(/\saria-modal=/g)).toHaveLength(1);
  });
});
