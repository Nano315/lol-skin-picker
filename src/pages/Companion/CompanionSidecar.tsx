import { useCallback } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Dices,
  Lock,
  LockOpen,
  Palette,
  RefreshCw,
  Sparkles,
  X,
  type LucideIcon,
} from "lucide-react";

import ChromaBalls from "@/components/skin/ChromaBalls";
import RollStatus from "@/components/skin/RollStatus";
import { PlayerRow } from "@/components/rooms/PlayerRow";
import TitleBarButton from "@/components/layout/TitleBarButton";
import { Button, GlassCard, Kbd } from "@/components/ui";
import { api, companionApi } from "@/features/api";
import { useCompanionHotkeys } from "@/features/companion/useCompanionHotkeys";
import { useCompanionRoom } from "@/features/companion/useCompanionRoom";
import { useConnection } from "@/features/hooks/useConnection";
import { useOwnedSkins } from "@/features/hooks/useOwnedSkins";
import { useSelection } from "@/features/hooks/useSelection";
import type { OwnedSkin, Selection } from "@/features/types";
import { useMatchLock } from "@/features/matchLock/useMatchLock";
import {
  canReroll,
  useRerollAction,
  type RerollKind,
} from "@/features/hooks/useRerollAction";
import { extractChromaColor } from "@/features/utils/displayText";
import { championArtUrl, skinIndexOf } from "@/features/utils/championArt";
import { cn } from "@/lib/utils";

/**
 * Draft Companion — le sidecar, docke a cote du client League.
 *
 * Il s'ouvre des l'entree en champ select, AVANT le pick : attendre que la
 * fenetre apparaisse au moment ou on verrouille couterait les quelques
 * secondes qui comptent. Ce qu'il attend, ce qu'il fait et ce qui vient de se
 * passer, c'est `RollStatus` qui le dit, avec les memes phrases que la fenetre
 * principale.
 *
 * Tout vit dans UNE carte, jamais dans une zone a bords flous :
 * un bloc pleine largeur qui se fond dans le fond n'a pas de contour, et un
 * etat vide sans contour ressemble a un chargement rate. La carte est celle de
 * l'app (`GlassCard`), pas une imitation.
 *
 * Largeur 260-400 px : chaque bloc doit tenir a 260. La carte est le seul
 * element elastique, elle absorbe la hauteur donnee a la fenetre.
 */

export default function CompanionSidecar() {
  const { status } = useConnection();
  const skins = useOwnedSkins();
  const [selection, setSelection] = useSelection();
  const { locked: matchLocked, setLocked: setMatchLocked } = useMatchLock();
  const room = useCompanionRoom();
  const hotkeys = useCompanionHotkeys();
  const reduced = useReducedMotion();

  const activeSkin = skins.find((s) => s.id === selection.skinId);
  const chromas = activeSkin?.chromas ?? [];
  const activeChroma = chromas.find((c) => c.id === selection.chromaId);
  const canRerollChroma = !!selection.canRerollChroma;
  const canRoll =
    status === "connected" && canReroll(selection.roll) && !matchLocked;

  const refreshSelection = useCallback(async () => {
    setSelection(await api.getSelection());
  }, [setSelection]);

  const { pending, run: runAction } = useRerollAction({
    canAct: canRoll,
    canRerollChroma,
    onChanged: refreshSelection,
  });

  async function selectChroma(variantId: number) {
    // variantId = skinId (base) OU chromaId — meme IPC dans les deux cas.
    await api.applySkinId(variantId);
    setSelection(await api.getSelection());
  }

  return (
    // `bg-glow-radial` par-dessus `bg-bg` : c'est le meme halo violet que
    // `Background` pose en haut de la fenetre principale.
    <div className="flex h-screen w-screen flex-col overflow-hidden border-l border-accent/30 bg-bg bg-glow-radial text-ink">
      <TitleBar />

      {/* Fenetre trop basse pour tout montrer : c'est ici qu'on defile, les
          actions en dessous restent toujours visibles.
          Rythme vertical : chaque bloc porte sa propre marge HAUTE, jamais
          basse — les blocs qui suivent sont conditionnels (chromas, equipe) et
          des marges basses cumuleraient des trous variables. */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex flex-1 px-3">
          <PreviewCard
            selection={selection}
            skins={skins}
            shortcut={hotkeys.both}
            skinName={activeSkin?.name}
            chromaLabel={
              activeChroma ? extractChromaColor(activeChroma.name) : "Default"
            }
            reduced={!!reduced}
          />
        </div>

        {chromas.length > 0 && (
          <div className="shrink-0 px-3 pt-3">
            <ChromaBalls
              championId={selection.championId}
              skinId={selection.skinId}
              chromas={chromas}
              currentChromaId={selection.chromaId}
              onSelect={(id) => void selectChroma(id)}
              disabled={matchLocked || selection.roll === "rolling"}
            />
          </div>
        )}

        {room && <TeamStrip room={room} />}
      </div>

      <Actions
        // Le hook porte deja son propre verrou pendant un reroll : `!pending`
        // ne sert qu'a griser les boutons.
        canAct={canRoll && !pending}
        pending={pending}
        canRerollChroma={canRerollChroma}
        onAction={(kind) => void runAction(kind)}
        hotkeys={hotkeys}
        teamAction={room?.teamAction ?? null}
        onTeamAction={() => void companionApi.sendAction({ type: "rerollTeam" })}
        matchLocked={matchLocked}
        hasSkin={!!selection.skinId}
        onToggleLock={() => setMatchLocked(!matchLocked)}
      />
    </div>
  );
}

/* ---------- Barre de titre ---------- */

/**
 * Exactement la barre de titre de la fenetre principale : meme hauteur (h-8),
 * meme zone de drag pleine largeur, memes boutons — `TitleBarButton` est le
 * composant partage. Pas de libelle ni de poignee : la fenetre principale n'en
 * a pas non plus, et deux barres qui se ressemblent "presque" se remarquent
 * plus que deux barres identiques.
 *
 * Une seule commande. Ni reduire ni agrandir n'ont de sens pour un sidecar
 * dimensionne a la main, et la croix veut dire "pas cette draft" : elle masque
 * sans toucher a l'option.
 */
function TitleBar() {
  return (
    <div className="drag-region flex h-8 shrink-0 items-center justify-end">
      <div className="no-drag flex h-full items-center">
        <TitleBarButton
          onClick={() => void companionApi.hide()}
          aria-label="Close"
          variant="danger"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </TitleBarButton>
      </div>
    </div>
  );
}

/* ---------- Carte preview ---------- */

function PreviewCard({
  selection,
  skins,
  shortcut,
  skinName,
  chromaLabel,
  reduced,
}: {
  selection: Selection;
  skins: OwnedSkin[];
  /** Raccourci global qui relance, ou null s'il n'est pas actif. */
  shortcut: string | null;
  skinName?: string;
  chromaLabel: string;
  reduced: boolean;
}) {
  /**
   * `loading` et non `splash`.
   *
   * Le splash art fait 1215x717 et le champion n'y est pas place au meme
   * endroit d'un skin a l'autre : dans une colonne verticale on n'en garde
   * qu'un tiers de la largeur, et aucune `object-position` fixe ne peut tomber
   * juste pour tous les skins — d'ou le Nami dont on ne voyait que le baton.
   *
   * La loading art est le meme visuel deja recadre par Riot en 308x560
   * portrait, centre sur le champion. Meme host (deja autorise par la CSP),
   * meme numerotation de skin, et beaucoup plus leger. Le ratio de la carte
   * (~0.6) est proche du sien (0.55) : le recadrage restant est marginal.
   */
  const artUrl =
    selection.skinId && selection.championAlias
      ? championArtUrl(
          "loading",
          selection.championAlias,
          skinIndexOf(selection.championId, selection.skinId)
        )
      : null;

  return (
    // `p-0` ecrase le `p-6` de GlassCard : le splash va jusqu'aux bords.
    <GlassCard className="flex flex-1 p-0">
      <AnimatePresence mode="wait" initial={false}>
        {artUrl ? (
          <motion.img
            key={`${selection.championId}-${selection.skinId}`}
            src={artUrl}
            alt=""
            // Leger biais vers le haut : quand la fenetre est plus allongee que
            // l'image, le rognage se fait en hauteur, et mieux vaut mordre sur
            // les pieds que sur le visage.
            className="absolute inset-0 h-full w-full object-cover object-[50%_38%]"
            initial={reduced ? false : { opacity: 0, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.01 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          />
        ) : null}
      </AnimatePresence>

      {/* Legende posee SUR le splash plutot qu'en dessous : ca rend la hauteur
          gagnee au splash. Dans le flux, pour que la carte ne soit jamais plus
          petite que son texte. Sans skin, la phrase d'etat occupe la carte. */}
      <div
        className={cn(
          "relative flex w-full min-w-0 flex-col px-3 pb-3",
          selection.skinId
            ? "mt-auto bg-gradient-to-t from-black via-black/75 to-transparent pt-10"
            : "items-center justify-center px-5 pt-3 text-center"
        )}
      >
        {skinName && (
          <>
            <p className="m-0 truncate text-base font-bold text-white">
              {skinName}
            </p>
            <p className="m-0 truncate text-xs text-white/80">
              {selection.championName} · {chromaLabel}
            </p>
          </>
        )}
        <RollStatus
          selection={selection}
          skins={skins}
          shortcut={shortcut}
          className={cn(
            "text-sm",
            selection.skinId
              ? "mt-2"
              : "[&_svg]:mx-auto [&_svg]:mb-3 [&_svg]:block [&_svg]:h-6 [&_svg]:w-6"
          )}
        />
      </div>
    </GlassCard>
  );
}

/* ---------- Bande d'equipe (premade) ---------- */

/**
 * La phrase et les lignes de la fenetre principale, sans les skins : savoir QUI
 * n'a pas encore verrouille vaut mieux que savoir combien.
 *
 * Lecture seule. Expulsion, invitations et choix du theme restent dans la grande
 * fenetre : le sidecar n'est pas une seconde app.
 */
function TeamStrip({ room }: { room: CompanionRoomState }) {
  return (
    <section
      aria-label="Team"
      className="mt-3 shrink-0 border-y border-white/10 bg-white/5 px-3 py-2.5 text-xs"
    >
      <p role="status" className="m-0 text-sm font-semibold text-white">
        {room.sentence}
      </p>
      <ul className="m-0 mt-1 list-none p-0">
        {room.members.map((player) => (
          <PlayerRow key={player.id} player={player} className="min-h-7" />
        ))}
      </ul>
    </section>
  );
}

/* ---------- Actions ---------- */

function Actions({
  canAct,
  pending,
  canRerollChroma,
  onAction,
  hotkeys,
  teamAction,
  onTeamAction,
  matchLocked,
  hasSkin,
  onToggleLock,
}: {
  canAct: boolean;
  pending: RerollKind | null;
  canRerollChroma: boolean;
  onAction: (kind: RerollKind) => void;
  /** Accelerateurs actifs. Une entree nulle = pas de pastille affichee. */
  hotkeys: CompanionHotkeyMap;
  /** Libelle du bouton d'equipe, ou null : pas proprietaire, ou rien a lancer. */
  teamAction: string | null;
  onTeamAction: () => void;
  matchLocked: boolean;
  /** Sans skin, il n'y a rien a garder. */
  hasSkin: boolean;
  onToggleLock: () => void;
}) {
  const LockIcon = matchLocked ? LockOpen : Lock;
  return (
    <div className="flex shrink-0 flex-col gap-2 p-3">
      {teamAction && (
        <Button
          variant="secondary"
          onClick={onTeamAction}
          icon={<Sparkles className="h-4 w-4 shrink-0" aria-hidden />}
        >
          {teamAction}
        </Button>
      )}

      <Button
        size="lg"
        onClick={() => onAction("both")}
        loading={pending === "both"}
        disabled={!canAct}
        aria-label="Reroll skin and chroma"
        aria-keyshortcuts={hotkeys.both ?? undefined}
        icon={<Dices className="h-5 w-5" aria-hidden />}
      >
        Reroll
        {hotkeys.both && <Kbd className="ml-2">{hotkeys.both}</Kbd>}
      </Button>

      <div className="flex gap-2">
        <SecondaryAction
          label="Skin"
          icon={RefreshCw}
          shortcut={hotkeys.skin}
          spinning={pending === "skin"}
          disabled={!canAct}
          onClick={() => onAction("skin")}
        />
        <SecondaryAction
          label="Chroma"
          icon={Palette}
          shortcut={hotkeys.chroma}
          spinning={pending === "chroma"}
          disabled={!canAct || !canRerollChroma}
          onClick={() => onAction("chroma")}
        />
      </div>

      <Button
        variant={matchLocked ? "secondary" : "ghost"}
        size="sm"
        onClick={onToggleLock}
        disabled={!matchLocked && !hasSkin}
        title={
          matchLocked
            ? "Let rerolls and the team theme change it again"
            : "Rerolls and the team theme won't change it this game"
        }
        icon={<LockIcon className="h-4 w-4" aria-hidden />}
      >
        {matchLocked ? "Unlock" : "Keep this skin"}
      </Button>
    </div>
  );
}

/** Raccourci sous le nom : a 260 px, les deux ne tiennent pas sur une ligne. */
function SecondaryAction({
  label,
  icon: Icon,
  shortcut,
  spinning,
  disabled,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  /** Accelerateur global, ou null s'il n'a pas pu etre enregistre. */
  shortcut: string | null;
  spinning: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="secondary"
      onClick={onClick}
      disabled={disabled}
      aria-label={`Reroll ${label.toLowerCase()}`}
      aria-keyshortcuts={shortcut ?? undefined}
      className="flex-1 px-2"
    >
      <span className="flex items-center justify-center gap-2">
        <Icon
          className={cn("h-4 w-4", spinning && "animate-spin")}
          aria-hidden
        />
        {label}
      </span>
      {shortcut && <Kbd className="mx-auto mt-1 block w-fit">{shortcut}</Kbd>}
    </Button>
  );
}
