import { useEffect, useState, useCallback, useRef } from "react";
import { roomsClient, type RoomState } from "../roomsClient";
import type { AppError } from "../types";

// Error codes that are fatal and require leaving the room
const FATAL_ERROR_CODES = ["ROOM_NOT_FOUND", "MEMBER_NOT_FOUND", "KICKED"];

// Error codes that can be retried
const RETRYABLE_ERROR_CODES = ["NETWORK_ERROR", "INTERNAL_ERROR"];

export function useRooms() {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [joined, setJoined] = useState(false);
  const [error, setError] = useState<AppError | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  // Store last action for retry
  const lastActionRef = useRef<{ type: "create" | "join"; args: string[] } | null>(null);

  // Subscribe to room updates & errors
  useEffect(() => {
    const onRoomUpdate = (nextRoom: RoomState | null) => {
      setRoom(nextRoom);
      setJoined(roomsClient.isJoined());
      if (nextRoom) setError(null); // Clear error on successful update
    };

    const onErrorUpdate = (newError: AppError) => {
      setError(newError);
      setIsLoading(false); // Stop loading on error
    };

    const unsubscribeRoom = roomsClient.subscribe(onRoomUpdate);
    const unsubscribeError = roomsClient.onError(onErrorUpdate);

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

  // Actions
  const create = useCallback(async (name: string): Promise<RoomState | null> => {
    setIsLoading(true);
    setError(null);
    lastActionRef.current = { type: "create", args: [name] };
    try {
      const { room: newRoom } = await roomsClient.createRoom(name);
      roomsClient.connect();
      lastActionRef.current = null; // Clear on success
      return newRoom;
    } catch (e) {
      // Error is already handled by the onError listener & toast callback
      // We just need to stop the loading state and return null to the caller
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const join = useCallback(async (code: string, name: string) => {
    setIsLoading(true);
    setError(null);
    lastActionRef.current = { type: "join", args: [code, name] };
    try {
      await roomsClient.joinRoom(code, name);
      roomsClient.connect();
      lastActionRef.current = null; // Clear on success
    } catch (e) {
       // Error is already handled by the onError listener & toast callback
    } finally {
      setIsLoading(false);
    }
  }, []);

  const leave = useCallback(() => {
    roomsClient.leaveRoom();
    setJoined(false);
    setRoom(null);
    setError(null);
    lastActionRef.current = null;
  }, []);

  // Retry last failed action
  const retry = useCallback(async () => {
    const lastAction = lastActionRef.current;
    if (!lastAction) return;

    setIsRetrying(true);
    setError(null);

    try {
      if (lastAction.type === "create") {
        await roomsClient.createRoom(lastAction.args[0]);
        roomsClient.connect();
        lastActionRef.current = null;
      } else if (lastAction.type === "join") {
        await roomsClient.joinRoom(lastAction.args[0], lastAction.args[1]);
        roomsClient.connect();
        lastActionRef.current = null;
      }
    } catch (e) {
      // Error handled by listener
    } finally {
      setIsRetrying(false);
    }
  }, []);

  // Check if current error is retryable
  const canRetry = error ? RETRYABLE_ERROR_CODES.includes(error.code) && lastActionRef.current !== null : false;

  // Check if current error is fatal (requires going back home)
  const isFatalError = error ? FATAL_ERROR_CODES.includes(error.code) : false;

  // Clear all pending suggestions
  const clearSuggestions = useCallback(() => {
    setSuggestedColorsMap({});
  }, []);

  return {
    room,
    joined,
    error,
    isLoading,
    isRetrying,
    canRetry,
    isFatalError,
    create,
    join,
    leave,
    retry,
    suggestColor: roomsClient.suggestColor.bind(roomsClient),
    suggestedColorsMap,
    clearSuggestions,
  };
}