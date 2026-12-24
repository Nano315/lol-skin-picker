import { useEffect, useMemo, useState } from "react";
import { api } from "@/features/api";
import { useOwnedChampions } from "@/features/championLibrary/useChampionLibrary";
import { useGameflow } from "@/features/hooks/useGameflow";

export interface RecentSkin {
  championId: number;
  championAlias: string;
  championName: string;
  skinId: number;
  chromaId: number;
}

interface RecentSkins {
  /** Les plus recents d'abord. Vide tant que LoL n'a pas donne les champions. */
  skins: RecentSkin[];
  /** Aucune partie jouee avec l'app. */
  firstUse: boolean;
}

/** Derniere liste connue : revenir sur Solo ne doit pas la faire clignoter. */
let known: RecentSkins = { skins: [], firstUse: false };

/** Les derniers skins joues, tous champions confondus. */
export function useGlobalRecentSkins(limit = 10): RecentSkins {
  const phase = useGameflow();
  const { champions } = useOwnedChampions();
  const [history, setHistory] = useState<Awaited<
    ReturnType<typeof api.getGlobalRecentHistory>
  > | null>(null);

  // A chaque phase aussi : apres une partie, la fenetre revient sans le focus.
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      api.getGlobalRecentHistory(limit).then(
        (rows) => {
          if (!cancelled) setHistory(rows);
        },
        () => {}
      );
    };
    load();
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", load);
    };
  }, [limit, phase]);

  const fresh = useMemo<RecentSkins | null>(() => {
    if (!history || (history.length > 0 && champions.length === 0)) return null;
    const byId = new Map(champions.map((c) => [c.id, c] as const));
    return {
      firstUse: history.length === 0,
      skins: history.flatMap(({ championId, skinId, chromaId }) => {
        const champion = byId.get(championId);
        // Champion prete par la rotation gratuite : on n'a plus son visuel.
        if (!champion) return [];
        return {
          championId,
          championAlias: champion.alias,
          championName: champion.name,
          skinId,
          chromaId,
        };
      }),
    };
  }, [history, champions]);

  useEffect(() => {
    if (fresh) known = fresh;
  }, [fresh]);

  return fresh ?? known;
}
