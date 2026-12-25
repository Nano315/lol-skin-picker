import { useEffect } from "react";
import { api } from "@/features/api";
import { useGameflow } from "@/features/hooks/useGameflow";
import { roomsClient } from "@/features/roomsClient";

const REFRESH_MS = 5_000;

/**
 * Dit au serveur avec qui le joueur est dans son salon LoL, pour que ceux qui
 * ont l'app se retrouvent dans une room sans se donner de code.
 */
export function LobbyConnector() {
  const phase = useGameflow();

  useEffect(() => {
    let cancelled = false;
    const read = async () => {
      const members = await api.getLobbyMembers();
      if (members && !cancelled) roomsClient.setLobby(members);
    };
    void read();
    // On entre et on sort d'un salon sans que la phase change.
    const timer =
      phase === "Lobby" ? setInterval(() => void read(), REFRESH_MS) : undefined;
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [phase]);

  return null;
}
