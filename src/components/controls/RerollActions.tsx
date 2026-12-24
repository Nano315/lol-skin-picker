import { useEffect, type ReactNode } from "react";
import { Dices, Lock, LockOpen, Palette, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui";
import { useMatchLock } from "@/features/matchLock/useMatchLock";
import { canReroll, useRerollAction } from "@/features/hooks/useRerollAction";
import type { OwnedSkin, Selection } from "@/features/types";
import { cn } from "@/lib/utils";

/**
 * Le focus vient-il de la touche Tab ? Un bouton clique a la souris le garde
 * aussi, mais son proprietaire attend toujours d'Espace qu'il relance. Suivi
 * des le chargement du module : ce clic peut preceder de loin la selection
 * (onglet, barre de titre).
 */
let focusFromTab = false;
window.addEventListener("pointerdown", () => (focusFromTab = false), true);
window.addEventListener(
  "keydown",
  (e) => {
    if (e.key === "Tab") focusFromTab = true;
  },
  true
);

type RerollActionsProps = {
  selection: Selection;
  skins: OwnedSkin[];
  onChanged: () => void;
  /** Dans une room : ces boutons ne changent que le joueur. */
  room?: boolean;
  /** Le bouton du chef pour toute l'équipe : il passe devant. */
  children?: ReactNode;
};

/**
 * Une rangée, la même dans Solo et dans Premade, montée pendant la sélection
 * des champions. Hors d'état d'agir, les boutons restent en place, grisés :
 * `RollStatus` dit pourquoi, et rien ne bouge au moment du verrouillage.
 *
 * Raccourcis clavier : Space = both, S = skin only, C = chroma only.
 */
export default function RerollActions({
  selection,
  skins,
  onChanged,
  room = false,
  children,
}: RerollActionsProps) {
  const { locked: kept, setLocked: setKept } = useMatchLock();

  const canInteract = canReroll(selection.roll) && !kept;

  const canRerollChroma = !!selection.canRerollChroma;
  const currentSkin = skins.find((s) => s.id === selection.skinId);

  const { pending, run: runAction } = useRerollAction({
    canAct: canInteract,
    canRerollChroma,
    onChanged,
  });

  // Raccourcis clavier. On ignore les events quand un input/textarea est
  // focus, ou quand l'utilisateur tient un modifier (Cmd/Ctrl/Alt) —
  // on ne veut pas intercepter Ctrl+S, Alt+Space, etc. Idem derriere une
  // fenetre modale, et pour Espace sur un bouton atteint avec Tab : la touche
  // doit l'activer.
  useEffect(() => {
    function isEditableTarget(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
      return target.isContentEditable;
    }

    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (isEditableTarget(e.target)) return;
      if (document.querySelector('[aria-modal="true"]')) return;

      // `runAction` porte ses propres gardes (rien a relancer, relance en
      // cours) : ici on ne decide que s'il faut consommer la touche.
      if (e.code === "Space") {
        if (
          focusFromTab &&
          e.target instanceof Element &&
          e.target.closest("button, a")
        )
          return;
        // Meme sans rien a relancer : Espace rappuierait sinon sur le bouton
        // qu'on vient de cliquer, et "Keep this skin" deviendrait "Unlock".
        e.preventDefault();
        void runAction("both");
      } else if (e.code === "KeyS") {
        e.preventDefault();
        void runAction("skin");
      } else if (e.code === "KeyC" && canRerollChroma) {
        e.preventDefault();
        void runAction("chroma");
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canRerollChroma, runAction]);

  const blocked = !canInteract || !!pending;

  return (
    <div className="flex flex-wrap items-stretch gap-3 max-lg:gap-2">
      {children}
      <Button
        variant={children ? "secondary" : "primary"}
        size="lg"
        className="flex-[2] whitespace-nowrap max-lg:px-4"
        icon={<Dices className="h-5 w-5" aria-hidden />}
        onClick={() => void runAction("both")}
        loading={pending === "both"}
        disabled={blocked}
        title="New skin and chroma"
        aria-label={
          room ? "Reroll mine: skin and chroma" : "Reroll skin and chroma"
        }
        aria-keyshortcuts="Space"
      >
        {room ? "Reroll mine" : "Reroll"}
        <Shortcut>Space</Shortcut>
      </Button>

      <Button
        variant="secondary"
        className="flex-1 whitespace-nowrap max-lg:px-4"
        icon={<RefreshCw className="h-4 w-4" aria-hidden />}
        onClick={() => void runAction("skin")}
        loading={pending === "skin"}
        disabled={blocked}
        title="New skin, without a chroma"
        aria-label="Reroll skin only"
        aria-keyshortcuts="S"
      >
        Skin only
        <Shortcut hideWhenNarrow={room}>S</Shortcut>
      </Button>

      <Button
        variant="secondary"
        className="flex-1 whitespace-nowrap max-lg:px-4"
        icon={<Palette className="h-4 w-4" aria-hidden />}
        onClick={() => void runAction("chroma")}
        loading={pending === "chroma"}
        disabled={blocked || !canRerollChroma}
        title={
          canRerollChroma
            ? "New chroma for this skin"
            : currentSkin?.chromas.length
              ? "You excluded its other chromas"
              : "This skin has no chromas"
        }
        aria-label="Reroll chroma"
        aria-keyshortcuts="C"
      >
        Chroma
        <Shortcut hideWhenNarrow={room}>C</Shortcut>
      </Button>

      {/* Meme place pour la sortie que pour l'entree. */}
      <Button
        variant="secondary"
        className="flex-1 whitespace-nowrap max-lg:px-4"
        icon={
          kept ? (
            <LockOpen className="h-4 w-4" aria-hidden />
          ) : (
            <Lock className="h-4 w-4" aria-hidden />
          )
        }
        onClick={() => setKept(!kept)}
        disabled={!kept && !selection.skinId}
        title={
          kept
            ? "Let rerolls and the team theme change it again"
            : "Rerolls and the team theme won't change it this game"
        }
      >
        {kept ? "Unlock" : "Keep this skin"}
      </Button>
    </div>
  );
}

function Shortcut({
  children,
  hideWhenNarrow,
}: {
  children: string;
  hideWhenNarrow?: boolean;
}) {
  return (
    <kbd
      aria-hidden
      className={cn(
        "ml-2 rounded-md bg-black/25 px-1.5 py-0.5 font-sans text-xs font-semibold text-white/90 ring-1 ring-white/20",
        hideWhenNarrow && "max-lg:hidden"
      )}
    >
      {children}
    </kbd>
  );
}
