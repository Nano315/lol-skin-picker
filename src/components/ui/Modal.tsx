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
 * Fenetre modale : Echap, la croix et un clic a cote la ferment. A monter sous
 * `AnimatePresence`, qui joue la sortie.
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
        className="fixed inset-x-0 bottom-0 top-8 z-40 bg-black/55 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        onClick={intro ? undefined : onClose}
        aria-hidden
      />

      <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-6">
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
            "relative w-full overflow-hidden outline-none",
            intro ? "max-w-[560px]" : "max-w-sm",
            "rounded-3xl border border-white/[0.08] bg-white/[0.04] shadow-glass backdrop-blur-xl",
            isPresent && "pointer-events-auto"
          )}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />

          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={cn(
                  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white ring-1 ring-white/20",
                  danger
                    ? "from-rose-500 to-rose-700 shadow-[0_0_16px_rgba(244,63,94,0.45)]"
                    : "from-accent-strong to-accent shadow-accent-glow"
                )}
                aria-hidden
              >
                {icon}
              </span>
              <h3
                id={titleId}
                className={cn(
                  "m-0 font-bold tracking-tight text-white",
                  intro ? "text-xl" : "text-base"
                )}
              >
                {title}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={cn(
                "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors",
                "hover:bg-white/[0.08] hover:text-white",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30"
              )}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          {/* framer-motion attend la sortie de chaque enfant `layout`, meme
              retire entre-temps : sans cette coupure, la fenetre fermee
              resterait posee, invisible, et prendrait tous les clics. */}
          <PresenceContext.Provider value={null}>
            <div className="px-5 py-3 text-sm leading-relaxed text-white/85">
              {children}
            </div>
          </PresenceContext.Provider>

          <div className="flex items-center gap-2.5 border-t border-white/[0.06] px-5 py-4 pb-[18px]">
            {footer}
          </div>
        </motion.div>
      </div>
    </>
  );
}
