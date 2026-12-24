import { useEffect, useState, useCallback, useRef } from "react";
import { roomsClient, type RoomState } from "../roomsClient";
import type { AppError } from "../types";
import { useSocketConnectionStatus } from "./useSocketConnectionStatus";

// Les autres refus (mauvais code, room pleine...) se repeteraient a l'identique.
const RETRYABLE_ERROR_CODES = ["SERVER_UNREACHABLE", "INTERNAL_ERROR"];

export function useRooms() {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [pending, setPending] = useState<"create" | "join" | null>(null);

  // Derniere demande, pour le bouton "Retry"
  const lastRequestRef = useRef<() => void>(() => {});

  // Subscribe to room updates & errors
  useEffect(() => {
    const onRoomUpdate = (nextRoom: RoomState | null) => {
      setRoom(nextRoom);
      setJoined(roomsClient.isJoined());
      if (nextRoom) setError(null); // Clear error on successful update
    };

    const unsubscribeRoom = roomsClient.subscribe(onRoomUpdate);
    const unsubscribeError = roomsClient.onError(setError);

    if (roomsClient.isJoined()) {
      roomsClient.connect();
    }

    return () => {
      unsubscribeRoom();
      unsubscribeError();
    };
  }, []);

  // Une combinaison appliquee rend les suggestions caduques
  useEffect(() => roomsClient.onGroupCombo(() => setSuggestedColorsMap({})), []);

  // Handle color suggestions - store both skinId and chromaId
  const [suggestedColorsMap, setSuggestedColorsMap] = useState<Record<string, { skinId: number; chromaId: number }>>({});
  useEffect(() => {
    const unsubscribe = roomsClient.onColorSuggestionReceived(({ memberId, skinId, chromaId }) => {
      setSuggestedColorsMap((prev) => ({
        ...prev,
        [memberId]: { skinId, chromaId },
      }));
    });
    return unsubscribe;
  }, []);

  // Le serveur repond de nouveau : ce message n'est plus vrai.
  const serverStatus = useSocketConnectionStatus();
  useEffect(() => {
    if (serverStatus === "connected") {
      setError((e) => (e?.code === "SERVER_UNREACHABLE" ? null : e));
    }
  }, [serverStatus]);

  // Actions
  const enter = useCallback(
    async (
      kind: "create" | "join",
      request: () => Promise<{ room: RoomState }>
    ): Promise<RoomState | null> => {
      lastRequestRef.current = () => void enter(kind, request);
      setPending(kind);
      setError(null);
      try {
        const { room: newRoom } = await request();
        roomsClient.connect();
        return newRoom;
      } catch (e) {
        setError(e as AppError);
        return null;
      } finally {
        setPending(null);
      }
    },
    []
  );

  const create = useCallback(
    (name: string) => enter("create", () => roomsClient.createRoom(name)),
    [enter]
  );

  const join = useCallback(
    (code: string, name: string) =>
      enter("join", () => roomsClient.joinRoom(code, name)),
    [enter]
  );

  const leave = useCallback(() => {
    roomsClient.leaveRoom();
    setJoined(false);
    setRoom(null);
    setError(null);
  }, []);

  const canRetry = !!error && RETRYABLE_ERROR_CODES.includes(error.code);
  const retry = useCallback(() => lastRequestRef.current(), []);

  // Clear all pending suggestions
  const clearSuggestions = useCallback(() => {
    setSuggestedColorsMap({});
  }, []);

  return {
    room,
    joined,
    error,
    pending,
    canRetry,
    create,
    join,
    leave,
    retry,
    suggestColor: roomsClient.suggestColor.bind(roomsClient),
    suggestedColorsMap,
    clearSuggestions,
  };
}