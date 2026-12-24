import { api } from "@/features/api";
import { useIpcSnapshot } from "@/features/companion/useIpcSnapshot";

/**
 * Skins et chromas dont le joueur ne veut pas, par champion. Le main process en
 * est la source : il rediffuse tout a chaque changement. `null` tant que rien
 * n'est lu.
 */
export function useExclusions(): Record<number, number[]> | null {
  return useIpcSnapshot<Record<number, number[]> | null>(
    api.getAllExclusions,
    api.onExclusions,
    null
  );
}
