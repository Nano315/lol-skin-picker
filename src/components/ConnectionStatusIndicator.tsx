// src/components/ConnectionStatusIndicator.tsx
import type { AppError } from "@/features/types";
import { errorText } from "@/features/utils/errorMessages";
import { useSocketConnectionStatus } from "@/features/hooks/useSocketConnectionStatus";
import { Button } from "@/components/ui";
import { AlertTriangle, WifiOff, PlugZap, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  isConnected: boolean;
  error: AppError | null;
  /** Fourni seulement quand reessayer peut marcher. */
  onRetry?: () => void;
};

/**
 * Le seul bandeau de la page Premade, au-dessus des cartes. Une chose a la
 * fois, la plus genante d'abord : serveur injoignable, erreur, client LoL ferme.
 */
export function ConnectionStatusIndicator({ isConnected, error, onRetry }: Props) {
  // "connecting" : une tentative a deja echoue, ce n'est pas le demarrage.
  const serverDown = useSocketConnectionStatus() === "connecting";

  if (serverDown || error) {
    return (
      <div
        className={cn(
          "mb-5 flex flex-wrap items-center justify-center gap-3",
          "rounded-2xl border border-rose-400/30 bg-rose-500/[0.06] px-5 py-3",
          "text-sm font-medium text-rose-100 shadow-glass backdrop-blur-xl"
        )}
        role="alert"
      >
        {serverDown ? (
          <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
        ) : (
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
        )}
        <span>
          {serverDown
            ? "The rooms server isn't answering. We'll reconnect by ourselves. Solo still works."
            : errorText(error!)}
        </span>
        {!serverDown && onRetry && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onRetry}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden />}
          >
            Retry
          </Button>
        )}
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div
        className={cn(
          "mb-5 flex flex-wrap items-center justify-center gap-3",
          "rounded-2xl border border-amber-400/30 bg-amber-500/[0.06] px-5 py-3",
          "text-sm font-medium text-amber-100 shadow-glass backdrop-blur-xl"
        )}
        role="status"
      >
        <PlugZap className="h-4 w-4 shrink-0" aria-hidden />
        <span>League of Legends is closed. Open it to keep playing together.</span>
      </div>
    );
  }

  return null;
}
