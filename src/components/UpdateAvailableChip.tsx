import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUp,
  Download,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { Button, Chip } from "@/components/ui";
import { useUpdateAvailability } from "@/features/hooks/useUpdateAvailability";

/**
 * Petite pastille verte inseree dans la title bar a gauche des controles
 * de fenetre. Apparait des qu'un update est disponible (ou en cours de
 * download/installation) et reste visible tant que l'utilisateur ne l'a
 * pas applique.
 *
 * Suit exactement la meme logique de filtrage beta/release que le tray :
 * c'est le main process qui decide quel update est valide pour le canal
 * courant (cf. updaterHooks dans tray.ts), le renderer ne fait que
 * refleter l'etat broadcaste.
 */
export default function UpdateAvailableChip() {
  const { state, download, install } = useUpdateAvailability();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  // Ferme le popup au clic en dehors (pour pas qu'il reste ouvert quand
  // l'utilisateur retourne dans l'app).
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Ferme aussi sur Escape, classique.
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  // Une simple verification ratee ne change pas l'etat (cf. updaterHooks).
  const failed = state.status === "error";
  const visible =
    failed ||
    state.status === "available" ||
    state.status === "downloading" ||
    state.status === "downloaded";

  if (!visible) return null;

  const channelLabel =
    state.channel === "beta" ? "Beta" : state.channel === "latest" ? "Stable" : "";
  const versionLabel = state.newVersion ? `v${state.newVersion}` : "Update";

  // Mapping etat -> contenu visuel de la pastille
  const chipContent = (() => {
    if (state.status === "downloading") {
      const pct = state.percent ?? 0;
      return (
        <>
          <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
          <span>{pct}%</span>
        </>
      );
    }
    if (state.status === "downloaded") {
      return (
        <>
          <RotateCcw className="h-3 w-3" aria-hidden />
          <span>Restart to update</span>
        </>
      );
    }
    if (failed) {
      return (
        <>
          <AlertTriangle className="h-3 w-3" aria-hidden />
          <span>Update failed</span>
        </>
      );
    }
    return (
      <>
        <ArrowUp className="h-3 w-3" aria-hidden />
        <span>{versionLabel}</span>
      </>
    );
  })();

  const ariaLabel = (() => {
    if (state.status === "downloading")
      return `Downloading update ${state.percent ?? 0}%`;
    if (state.status === "downloaded")
      return `Update ${versionLabel} ready — restart to update`;
    if (failed) return "Update failed — click to try again";
    return `Update ${versionLabel} available — click for details`;
  })();

  return (
    <div
      ref={containerRef}
      className="no-drag relative flex h-full items-center pr-2"
    >
      <Chip
        tone={failed ? "warning" : "success"}
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel}
        aria-expanded={open}
        // 24 px dessines, 32 cliquables : toute la hauteur de la barre. `after`
        // part de l'interieur de la bordure, d'ou les 5 px.
        className="relative min-h-6 gap-1.5 px-2.5 text-xs after:absolute after:-inset-[5px] enabled:hover:text-white"
      >
        {/* Dot pulse a gauche pour attirer l'oeil — masque pendant le download
            pour eviter la collision visuelle avec le spinner. */}
        {state.status === "available" && (
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
          </span>
        )}
        {chipContent}
      </Chip>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Update details"
            initial={reduced ? false : { opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            // z-40 : reste au-dessus de l'accueil, ouvert au premier lancement.
            className="glass absolute right-0 top-full z-40 mt-2 w-72 bg-bg/95 p-4"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
                <Sparkles className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="m-0 text-base font-semibold text-white">
                  {state.status === "downloaded"
                    ? "Update ready"
                    : state.status === "downloading"
                      ? "Downloading update"
                      : failed
                        ? "Update failed"
                        : "Update available"}
                </h3>
                {state.newVersion && (
                  <p className="m-0 text-xs text-muted">
                    v{state.newVersion}
                    {channelLabel && ` (${channelLabel})`}
                  </p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="-mr-1 -mt-1"
                onClick={() => setOpen(false)}
                aria-label="Close"
                icon={<X className="h-4 w-4" aria-hidden />}
              />
            </div>

            {failed && (
              <p className="m-0 mt-3 text-sm text-white">
                Check your internet connection, then try again.
              </p>
            )}

            {state.currentVersion && (
              <p className="m-0 mt-3 text-xs text-muted">
                Current: v{state.currentVersion}
              </p>
            )}

            {state.status === "downloading" && (
              <div className="mt-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-success transition-[width] duration-300"
                    style={{ width: `${state.percent ?? 0}%` }}
                  />
                </div>
                <p className="m-0 mt-1.5 text-xs text-muted">
                  {state.percent ?? 0}% downloaded
                </p>
              </div>
            )}

            <div className="mt-4 flex items-center justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
                Later
              </Button>
              {state.status === "downloaded" ? (
                <Button
                  size="sm"
                  onClick={() => {
                    void install();
                  }}
                  icon={<RotateCcw className="h-4 w-4" aria-hidden />}
                >
                  Restart to update
                </Button>
              ) : (
                <Button
                  size="sm"
                  loading={state.status === "downloading"}
                  onClick={() => {
                    // L'echec revient par l'etat diffuse, la pastille l'affiche.
                    void download().catch(() => {});
                  }}
                  icon={<Download className="h-4 w-4" aria-hidden />}
                >
                  {state.status === "downloading"
                    ? "Downloading…"
                    : failed
                      ? "Try again"
                      : "Download"}
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
