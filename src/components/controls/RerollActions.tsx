import { useEffect } from "react";
import {
  Dices,
  Loader2,
  Lock,
  LockOpen,
  Palette,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui";
import { useMatchLock } from "@/features/matchLock/useMatchLock";
import { canReroll, useRerollAction } from "@/features/hooks/useRerollAction";
import type { OwnedSkin, Selection, ConnectionStatus } from "@/features/types";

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
  phase: string;
  status: ConnectionStatus;
  selection: Selection;
  skins: OwnedSkin[];
  onChanged: () => void;
  /**
   * External gating (room sync, group operation in flight, etc.). When true,
   * tous les boutons sont désactivés mais restent visibles pour ne pas
   * shifter le layout.
   */
  disabled?: boolean;
  /**
   * Mode multi (owner only) : bouton d'équipe, seul sur sa ligne. `label` null
   * = rien à lancer : le bouton reste en place, désactivé, pour éviter le
   * shift de layout.
   */
  teamAction?: { label: string | null; onClick: () => void };
};

/**
 * Une rangée, la même dans Solo et dans Premade. Hors d'état d'agir, les
 * boutons restent en place, grisés : `RollStatus` dit pourquoi, et rien ne
 * bouge au moment du verrouillage.
 *
 * Raccourcis clavier : Space = both, S = skin only, C = chroma only.
 */
export default function RerollActions({
  phase,
  status,
  selection,
  skins,
  onChanged,
  disabled: externallyDisabled = false,
  teamAction,
}: RerollActionsProps) {
  const { locked: kept, setLocked: setKept } = useMatchLock();

  const isConnected = status === "connected";
  const inChampSelect = phase === "ChampSelect";
  const canInteract =
    isConnected &&
    inChampSelect &&
    canReroll(selection.roll) &&
    !kept &&
    !externallyDisabled;

  const currentSkin = skins.find((s) => s.id === selection.skinId);
  const hasChromas = (currentSkin?.chromas?.length ?? 0) > 0;

  const { pending, run: runAction } = useRerollAction({
    canAct: canInteract,
    hasChromas,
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
      if (!inChampSelect) return;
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
      } else if (e.code === "KeyC" && hasChromas) {
        e.preventDefault();
        void runAction("chroma");
      }
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inChampSelect, hasChromas, runAction]);

  if (!isConnected || !inChampSelect) {
    return (
      <div className="flex min-h-[52px] items-center justify-center gap-2 text-sm text-muted">
        {!isConnected && (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        )}
        {isConnected
          ? "Waiting for champion select..."
          : "Waiting for League Client..."}
      </div>
    );
  }

  const blocked = !canInteract || !!pending;

  return (
    <div className="flex flex-wrap items-stretch gap-3">
      {teamAction && (
        <Button
          className="w-full"
          icon={<Sparkles className="h-5 w-5" aria-hidden />}
          onClick={teamAction.onClick}
          disabled={!teamAction.label || externallyDisabled || !!pending}
        >
          {teamAction.label ?? "Reroll team"}
          <span className="block text-xs font-medium text-white/90">
            {teamAction.label
              ? "New team theme for everyone ready"
              : "No team theme to roll"}
          </span>
        </Button>
      )}

      <Button
        size="lg"
        className="flex-[2]"
        icon={<Dices className="h-5 w-5" aria-hidden />}
        onClick={() => void runAction("both")}
        loading={pending === "both"}
        disabled={blocked}
        title="New skin and chroma"
        aria-label="Reroll skin and chroma"
        aria-keyshortcuts="Space"
      >
        Reroll
        <Shortcut>Space</Shortcut>
      </Button>

      <Button
        variant="secondary"
        className="flex-1"
        icon={<RefreshCw className="h-4 w-4" aria-hidden />}
        onClick={() => void runAction("skin")}
        loading={pending === "skin"}
        disabled={blocked}
        title="New skin, without a chroma"
        aria-label="Reroll skin only"
        aria-keyshortcuts="S"
      >
        Skin only
        <Shortcut>S</Shortcut>
      </Button>

      <Button
        variant="secondary"
        className="flex-1"
        icon={<Palette className="h-4 w-4" aria-hidden />}
        onClick={() => void runAction("chroma")}
        loading={pending === "chroma"}
        disabled={blocked || !hasChromas}
        title={
          hasChromas ? "New chroma for this skin" : "This skin has no chromas"
        }
        aria-label="Reroll chroma"
        aria-keyshortcuts="C"
      >
        Chroma
        <Shortcut>C</Shortcut>
      </Button>

      {/* Meme place pour la sortie que pour l'entree. */}
      <Button
        variant="secondary"
        className="flex-1"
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

function Shortcut({ children }: { children: string }) {
  return (
    <kbd
      aria-hidden
      className="ml-2 rounded-md bg-black/25 px-1.5 py-0.5 font-sans text-xs font-semibold text-white/90 ring-1 ring-white/20"
    >
      {children}
    </kbd>
  );
}
