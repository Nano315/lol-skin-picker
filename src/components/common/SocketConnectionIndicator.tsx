// src/components/common/SocketConnectionIndicator.tsx
import { Loader2, WifiOff } from "lucide-react";
import { Chip } from "@/components/ui";
import { useSocketConnectionStatus } from "@/features/hooks/useSocketConnectionStatus";

/**
 * Visual indicator for socket connection status (Story 4.8).
 * - Hidden when connected (avoids chrome noise in the happy path)
 * - Shows "Reconnecting..." when connecting
 * - Shows "Server offline" warning when fully disconnected
 */
export function SocketConnectionIndicator() {
  const status = useSocketConnectionStatus();
  if (status === "connected") return null;

  const isConnecting = status === "connecting";

  return (
    <Chip
      role="status"
      aria-live="polite"
      tone={isConnecting ? "warning" : "danger"}
    >
      {isConnecting ? (
        <Loader2 className="h-3 w-3 shrink-0 animate-spin" aria-hidden />
      ) : (
        <WifiOff className="h-3 w-3 shrink-0" aria-hidden />
      )}
      {isConnecting ? "Reconnecting..." : "Server offline"}
    </Chip>
  );
}
