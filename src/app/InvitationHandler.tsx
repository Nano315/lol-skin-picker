// src/app/InvitationHandler.tsx
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { InvitationCard } from "@/components/social/InvitationCard";
import { api } from "@/features/api";
import { useGameflow } from "@/features/hooks/useGameflow";
import { useReceivedInvites } from "@/features/hooks/useInvitations";
import { invitationStore } from "@/features/invitations/invitationStore";

/** Ensuite, la pastille de l'onglet Premade suffit. */
const FLOAT_MS = 30_000;

/**
 * Derniere invitation recue, posee sous l'en-tete sans rien bloquer. Jamais
 * pendant la selection des champions, ni sur la page Premade, qui les liste.
 */
export function InvitationHandler() {
  const navigate = useNavigate();
  const invitations = useReceivedInvites();
  const onPremade = useLocation().pathname === "/premade";
  const inChampSelect = useGameflow() === "ChampSelect";
  const reduced = useReducedMotion();
  /** Heure de reception de la derniere invitation deja montree assez longtemps. */
  const [shownUntil, setShownUntil] = useState(0);

  const invitation = invitations[invitations.length - 1];
  const receivedAt = invitation?.receivedAt ?? 0;
  const isNew = receivedAt > shownUntil;

  useEffect(() => {
    if (!isNew || inChampSelect) return;
    const timer = setTimeout(
      () => setShownUntil(receivedAt),
      onPremade ? 0 : FLOAT_MS
    );
    return () => clearTimeout(timer);
  }, [isNew, receivedAt, inChampSelect, onPremade]);

  // Lien d'invitation ou notification clique : la suite est sur Premade.
  useEffect(() => {
    const open = async (clicked: boolean) => {
      const roomCode = await api.takeJoinCode();
      if (roomCode) invitationStore.setLinkedRoom(roomCode);
      if (roomCode || clicked) navigate("/premade");
    };
    void open(false);
    return api.onOpenPremade(() => void open(true));
  }, [navigate]);

  return (
    // Toujours la, meme vide : un lecteur d'ecran n'annonce que ce qui arrive
    // dans une zone deja presente.
    <div
      aria-live="polite"
      className="fixed right-[max(1rem,calc((100vw-1200px)/2))] top-28 z-20 w-80"
    >
      <AnimatePresence>
        {invitation && isNew && !inChampSelect && !onPremade && (
          <motion.div
            key={receivedAt}
            initial={reduced ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <InvitationCard invitation={invitation} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
