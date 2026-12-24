import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { api } from "../api";
import { roomsClient } from "../roomsClient";
import type { Selection } from "../types";

/**
 * Selection a partager avec la room, ou null hors d'une room. Pour les
 * connecteurs montes dans AppShell : `useRooms` sert la page Premade.
 *
 * Relue a chaque entree : l'ecran garde le champion de la derniere partie
 * jusqu'a la suivante, et la room nous croirait prets.
 */
export function useRoomSelection(): Selection | null {
  const joined = useSyncExternalStore(
    useCallback((cb: () => void) => roomsClient.subscribe(cb), []),
    useCallback(() => roomsClient.isJoined(), [])
  );
  const [selection, setSelection] = useState<Selection | null>(null);

  useEffect(() => {
    if (!joined) return;
    let active = true;
    api.getSelection().then((s) => {
      if (active) setSelection(s);
    });
    const off = api.onSelection(setSelection);
    return () => {
      active = false;
      off();
      setSelection(null);
    };
  }, [joined]);

  return selection;
}
