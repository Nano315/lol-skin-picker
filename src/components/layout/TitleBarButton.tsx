import { cn } from "@/lib/utils";

/**
 * Bouton de barre de titre, partage par la fenetre principale et le sidecar de
 * draft.
 *
 * Extrait de `WindowTitleBar` quand le sidecar a eu besoin des memes controles :
 * deux copies auraient diverge des la premiere retouche, et c'est justement la
 * coherence entre les deux fenetres qui est en jeu ici.
 */
export default function TitleBarButton({
  children,
  onClick,
  variant = "default",
  "aria-label": ariaLabel,
}: {
  children: React.ReactNode;
  onClick: () => void;
  variant?: "default" | "danger";
  "aria-label": string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        // Anneau de focus vers l'interieur : le bouton touche le bord de la fenetre.
        "inline-flex h-full w-11 items-center justify-center text-muted transition-colors duration-150 hover:text-white focus-visible:-outline-offset-2",
        variant === "danger" ? "hover:bg-danger-cta" : "hover:bg-white/10"
      )}
    >
      {children}
    </button>
  );
}
