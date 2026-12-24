import { isArray, isPlainObject } from "./jsonGuards";
import { fetchWithTimeout } from "./fetchWithTimeout";

/** Alias interne ("MonkeyKing", pour les images) et nom affiche ("Wukong"). */
const champions = new Map<number, { alias: string; name: string }>();

export async function ensureAliasMap() {
  if (champions.size) return;
  const url =
    "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-summary.json";

  // Cette fonction est appelee depuis la boucle de poll des champion selects :
  // un appel qui pend fige la boucle entiere. D'ou le plafond de temps.
  const res = await fetchWithTimeout(url);
  // Sans ce controle, une page d'erreur HTML du CDN partait dans `.json()`,
  // qui rejette avec un message de parsing sans rapport avec la cause reelle.
  if (!res.ok) {
    throw new Error(`CommunityDragon a repondu ${res.status}`);
  }
  const payload = (await res.json()) as unknown;

  if (!isArray(payload)) return;
  for (const entry of payload) {
    if (
      isPlainObject(entry) &&
      typeof entry.id === "number" &&
      typeof entry.alias === "string"
    ) {
      champions.set(entry.id, {
        alias: entry.alias,
        name: typeof entry.name === "string" ? entry.name : entry.alias,
      });
    }
  }
}

export function getChampionAlias(id: number) {
  return champions.get(id)?.alias ?? "";
}

export function getChampionName(id: number) {
  return champions.get(id)?.name ?? "";
}
