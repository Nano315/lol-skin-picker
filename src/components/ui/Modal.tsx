import { useEffect, useId, useRef, type ReactNode } from "react";
import {
  motion,
  PresenceContext,
  useIsPresent,
  useReducedMotion,
} from "framer-motion";
import { X } from "lucide-react";
import { useModalA11y } from "@/features/hooks/useModalA11y";
import { cn } from "@/lib/utils";
import Button from "./Button";

type ModalProps = {
  title: string;
  icon: ReactNode;
  /** Action sans retour : medaillon rouge au lieu de violet. */
  danger?: boolean;
  /**
   * Fenetre d'accueil : plus grande, et un clic a cote ne la ferme pas. Au
   * premier lancement, ce clic sert souvent a ramener l'app devant LoL.
   */
  intro?: boolean;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
};

/**
 * La seule fenetre modale : Echap, la croix et un clic a cote la ferment. A
 * monter sous `AnimatePresence`, qui joue la sortie.
 */
export default function Modal({
  title,
  icon,
  danger = false,
  intro = false,
  onClose,
  children,
  footer,
}: ModalProps) {
  const reduced = useReducedMotion();
  // Pendant la sortie, un double-clic ne doit pas rejouer l'action.
  const isPresent = useIsPresent();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalA11y(dialogRef, onClose);
  // Un nouveau titre est un nouvel ecran : le bouton clique n'existe plus, et
  // un lecteur d'ecran doit annoncer la suite.
  useEffect(() => dialogRef.current?.focus({ preventScroll: true }), [title]);

  return (
    <>
      <motion.div
        // Sous la barre de titre : reduire ou fermer l'app reste possible.
        className="fixed inset-x-0 bottom-0 top-8 z-30 bg-black/55 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        onClick={intro ? undefined : onClose}
        aria-hidden
      />

      <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center p-6">
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          initial={reduced ? false : { opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -8 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            "glass w-full outline-none",
            intro ? "max-w-[560px]" : "max-w-sm",
            isPresent && "pointer-events-auto"
          )}
        >
          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={cn(
                  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ring-1 ring-white/20",
                  danger
                    ? "bg-danger-cta shadow-danger-glow"
                    : "bg-accent-cta shadow-accent-glow"
                )}
                aria-hidden
              >
                {icon}
              </span>
              <h3 id={titleId} className="m-0 text-xl font-bold text-white">
                {title}
              </h3>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Close"
              icon={<X className="h-4 w-4" aria-hidden />}
            />
          </div>

          {/* framer-motion attend la sortie de chaque enfant `layout`, meme
              retire entre-temps : sans cette coupure, la fenetre fermee
              resterait posee, invisible, et prendrait tous les clics. */}
          <PresenceContext.Provider value={null}>
            <div className="px-5 py-3 text-sm text-white">{children}</div>
          </PresenceContext.Provider>

          <div className="flex items-center gap-2.5 border-t border-white/10 px-5 py-4">
            {footer}
          </div>
        </motion.div>
      </div>
    </>
  );
}
