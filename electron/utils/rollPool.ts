/**
 * Ce qu'un tirage peut donner : les skins inclus, sans leurs chromas exclus.
 *
 * Une seule regle pour le moteur, le compte de la Library et la liste envoyee a
 * la room. Le skin de base (`championId * 1000`) n'y entre que si le joueur le
 * veut, ou s'il ne reste que lui : un skin exclu ne ressort jamais.
 */
export function rollPool<S extends { id: number; chromas: { id: number }[] }>(
  skins: S[],
  excluded: readonly number[],
  includeDefault: boolean
): S[] {
  const included = skins
    .filter((skin) => !excluded.includes(skin.id))
    .map((skin) => ({
      ...skin,
      chromas: skin.chromas.filter((chroma) => !excluded.includes(chroma.id)),
    }));

  const others = included.filter((skin) => skin.id % 1000 !== 0);
  if (others.length && !includeDefault) return others;
  if (included.length) return included;

  return skins
    .filter((skin) => skin.id % 1000 === 0)
    .map((skin) => ({ ...skin, chromas: [] }));
}
