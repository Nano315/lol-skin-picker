import { useCallback, useEffect, useState } from "react";
import { useConnection } from "@/features/hooks/useConnection";

const lcu = window.lcu;

export interface OwnedChampion {
  id: number;
  alias: string;
  name: string;
  mastery: number;
  skinCount: number;
}

export interface OwnedSkin {
  id: number;
  name: string;
  chromas: { id: number; name: string }[];
  championId: number;
}

/** LoL est detecte des son lancement, bien avant de savoir repondre. */
const RETRY_MS = 5000;

/**
 * Owned champions list with mastery points, fetched as soon as the client is
 * up and retried until it answers. Backed by a server-side cache (5 min TTL);
 * call `refresh()` to bypass and force a fresh LCU fetch.
 */
export function useOwnedChampions() {
  const { status } = useConnection();
  const [champions, setChampions] = useState<OwnedChampion[]>([]);
  const [loading, setLoading] = useState(true);
  /** Echecs de suite. */
  const [failures, setFailures] = useState(0);

  const fetchChampions = useCallback(async () => {
    setLoading(true);
    try {
      setChampions(await lcu.getOwnedChampions());
      setFailures(0);
    } catch {
      setFailures((n) => n + 1);
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    await lcu.invalidateChampionLibrary();
    await fetchChampions();
  }, [fetchChampions]);

  useEffect(() => {
    if (status === "connected") void fetchChampions();
  }, [status, fetchChampions]);

  useEffect(() => {
    if (!failures || status !== "connected") return;
    const timer = setTimeout(fetchChampions, RETRY_MS);
    return () => clearTimeout(timer);
  }, [failures, status, fetchChampions]);

  return { champions, loading, failed: failures > 0, refresh };
}

/**
 * Owned skins (with their owned chromas) for a given champion, `null` until
 * they are known. Backed by the same TTL cache as `useOwnedChampions`.
 */
export function useChampionSkins(championId: number) {
  const [skins, setSkins] = useState<OwnedSkin[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    lcu.getChampionSkins(championId).then(
      (data) => {
        if (!cancelled) setSkins(data);
      },
      () => {
        if (!cancelled) setFailed(true);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [championId, attempt]);

  return { skins, failed, retry: () => setAttempt((n) => n + 1) };
}
