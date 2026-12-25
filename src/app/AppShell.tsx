import { AnimatePresence } from "framer-motion";
import { RouterProvider } from "react-router-dom";
import { router } from "./routes";
import { useSyncPrefsWithBackend } from "@/features/hooks/useSyncPrefsWithBackend";
import MascotsLayer from "@/components/overlays/MascotsLayer";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { RoomsClientConnector } from "./RoomsClientConnector";
import { IdentityConnector } from "./IdentityConnector";
import { LobbyConnector } from "./LobbyConnector";
import { MatchLockSyncConnector } from "./MatchLockSyncConnector";
import { MatchLockBridge } from "@/features/matchLock/MatchLockBridge";
import { CompanionBridgeConnector } from "./CompanionBridgeConnector";
import { OwnedOptionsConnector } from "./OwnedOptionsConnector";
import { RoomSyncConnector } from "./RoomSyncConnector";
import { WelcomeFlow } from "@/components/onboarding/WelcomeFlow";
import { useOnboarding } from "@/features/onboarding/useOnboarding";
import { useConnection } from "@/features/hooks/useConnection";
import { useGameflow } from "@/features/hooks/useGameflow";
import { trackAppLaunch } from "@/features/analytics/tracker";

import { usePrefs } from "@/features/hooks/usePrefs";
import { useEffect } from "react";

export default function AppShell() {
  useSyncPrefsWithBackend();
  const { read } = usePrefs();
  const { state: onboarding, hydrated, markCompleted } = useOnboarding();
  const { status: lcuStatus } = useConnection();
  const inChampSelect = useGameflow() === "ChampSelect";

  // Track app launch
  useEffect(() => {
    trackAppLaunch();
  }, []);

  // Pre-warm the champion list (cached 5 min in main) as soon as the client is
  // up, so Solo's last picks and the Library don't wait for it.
  useEffect(() => {
    if (lcuStatus !== "connected") return;
    void window.lcu.getOwnedChampions().catch(() => {});
  }, [lcuStatus]);

  // Freezes the looping decor (base.css) while the champ select timer runs.
  useEffect(() => {
    document.body.classList.toggle("in-champ-select", inChampSelect);
  }, [inChampSelect]);

  useEffect(() => {
    const applyPerf = (val: boolean) => {
      document.body.classList.toggle("low-spec", val);
    };

    applyPerf(!!read("performanceMode"));

    // Cross-window changes come through the standard storage event; same-window
    // changes go through a custom "pref-changed" event dispatched by usePrefs.
    const storageHandler = () => {
      applyPerf(localStorage.getItem("pref-performanceMode") === "true");
    };
    const localHandler = (e: Event) => {
      const detail = (e as CustomEvent<{ key: string; value: boolean }>).detail;
      if (detail?.key === "performanceMode") applyPerf(!!detail.value);
    };

    window.addEventListener("storage", storageHandler);
    window.addEventListener("pref-changed", localHandler);
    return () => {
      window.removeEventListener("storage", storageHandler);
      window.removeEventListener("pref-changed", localHandler);
    };
  }, [read]);

  return (
    <ToastProvider>
      <AnimatePresence>
        {hydrated && !onboarding.welcomeCompleted && (
          <WelcomeFlow onDone={() => void markCompleted("welcomeCompleted")} />
        )}
      </AnimatePresence>
      <RoomsClientConnector />
      <IdentityConnector />
      <LobbyConnector />
      {/* Synchro de la room. Ici et pas dans /premade : elle doit survivre a la
          navigation, sinon changer de page coupe silencieusement le joueur de
          son equipe. */}
      <RoomSyncConnector />
      <OwnedOptionsConnector />
      {/* Recoit les bascules du lock venues du sidecar. Doit rester AVANT
          MatchLockSyncConnector dans l'ordre de montage : c'est ce dernier qui
          repousse ensuite l'etat vers le serveur de rooms. */}
      <MatchLockBridge />
      <MatchLockSyncConnector />
      {/* Pont premade vers le sidecar. Uniquement ici : cette fenetre detient
          les sockets et le memberToken, le sidecar n'a que des intentions. */}
      <CompanionBridgeConnector />
      <div>
        <RouterProvider router={router} />
        <MascotsLayer />
      </div>
    </ToastProvider>
  );
}
