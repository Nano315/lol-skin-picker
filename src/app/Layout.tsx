// src/app/Layout.tsx
import { Outlet } from "react-router-dom";
import { InvitationHandler } from "./InvitationHandler";
import Background from "@/components/ui/Background";
import WindowTitleBar from "@/components/layout/WindowTitleBar";
import { useRouteTracker } from "@/features/hooks/useRouteTracker";

/**
 * Root layout. The document itself does not scroll — the titlebar stays
 * pinned at the top while only the inner flex-1 column scrolls.
 */
export function Layout() {
  useRouteTracker();

  return (
    <>
      <Background />
      <div className="flex h-screen flex-col">
        <WindowTitleBar />
        {/* Place de la barre de defilement gardee des deux cotes : l'en-tete ne
            bouge pas d'une page a l'autre. */}
        <div className="relative z-10 flex-1 overflow-y-auto [scrollbar-gutter:stable_both-edges]">
          <Outlet />
        </div>
      </div>
      <InvitationHandler />
    </>
  );
}
