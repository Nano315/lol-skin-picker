import { useCallback, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { WifiOff } from "lucide-react";

import Header from "@/components/layout/Header";
import ChromaBalls from "@/components/skin/ChromaBalls";
import InclusionToggle from "@/components/skin/InclusionToggle";
import RollStatus from "@/components/skin/RollStatus";
import SkinPreview from "@/components/skin/SkinPreview";
import RerollActions from "@/components/controls/RerollActions";
import AutoRollPill from "@/components/controls/AutoRollPill";
import { GradientText, CardHeader } from "@/components/ui";
import { EmptyState } from "@/components/empty/EmptyState";
import { Coachmark } from "@/components/coachmark/Coachmark";
import { RecentSkinsCarousel } from "@/components/skin/RecentSkinsCarousel";

import { extractChromaColor } from "@/features/utils/displayText";
import { useConnection } from "@/features/hooks/useConnection";
import { useGameflow } from "@/features/hooks/useGameflow";
import { useOwnedSkins } from "@/features/hooks/useOwnedSkins";
import { useSelection } from "@/features/hooks/useSelection";
import { useChromaColor } from "@/features/hooks/useChromaColor";
import { useCoachmark } from "@/features/onboarding/useCoachmark";
import { useCompanionSuggestion } from "@/features/companion/useCompanionSuggestion";
import {
  useGlobalRecentSkins,
  type RecentSkinEntry,
} from "@/features/history/useGlobalRecentSkins";
import { api } from "@/features/api";
import { cn } from "@/lib/utils";
import type { Selection } from "@/features/types";

/**
 * Module-level: the last skin the carousel was previewing before Solo
 * unmounted. Restored on remount so the big Preview card never blanks
 * out for a render cycle while the carousel re-emits from index 0.
 * Pairs with the carousel's own `cachedActiveIndex` and the recent-skins
 * hook's `lastGoodResult` cache so coming back to Solo feels instant.
 */
let lastCarouselSkin: RecentSkinEntry | null = null;

/**
 * Build a `Selection`-shaped object from a recent skin entry, so the same
 * SkinPreview / useChromaColor pipeline that drives the live (in-game) view
 * can also drive the standby carousel preview without forking either.
 */
function syntheticSelection(skin: RecentSkinEntry): Selection {
  return {
    championId: skin.championId,
    championAlias: skin.championAlias,
    championName: skin.championName,
    skinId: skin.skinId,
    chromaId: skin.chromaId,
    locked: false,
  };
}

/** En haut du visuel : ni sur le nom du skin, ni sur son etat, ni sur les actions. */
const COACH_CLASS = "absolute right-3 top-3 bg-bg";

export default function Solo() {
  const { status, iconId } = useConnection();
  const phase = useGameflow();
  const skins = useOwnedSkins();
  const [selection, setSelection] = useSelection();
  const reduced = useReducedMotion();

  const inChampSelect = phase === "ChampSelect";
  const applied = inChampSelect && selection.roll === "applied";

  // Recent-skins carousel feed (standby mode). Cheap to keep mounted in all
  // states — the IPC fetch fires once on mount and on focus, no polling.
  const { skins: recentSkins, isFallback: recentIsFallback } =
    useGlobalRecentSkins(10);

  // Carousel reports its currently displayed skin (cycle / hover / click) via
  // this state. We feed it back into the Preview card upstairs so the big
  // splash mirrors the small thumbnail. `useCallback` keeps the prop stable —
  // otherwise the carousel's internal "did the parent change?" effect would
  // refire on every render of Solo.
  //
  // Initial value comes from `lastCarouselSkin` (module-level), so when the
  // user navigates away from Solo and back, the Preview keeps the splash
  // they were last seeing instead of flashing the fallback PNG for a frame.
  const [carouselSkin, setCarouselSkin] = useState<RecentSkinEntry | null>(
    () => lastCarouselSkin
  );
  const handleCarouselPreview = useCallback((skin: RecentSkinEntry | null) => {
    lastCarouselSkin = skin;
    setCarouselSkin(skin);
  }, []);

  // Effective selection driving the Preview card. In ChampSelect we always
  // show the live LCU selection. In standby we mirror the carousel; if the
  // carousel hasn't reported anything yet (cold mount) we fall back to the
  // live selection so the card never blanks out mid-transition.
  const previewSelection: Selection =
    inChampSelect || !carouselSkin
      ? selection
      : syntheticSelection(carouselSkin);

  const chromaColor = useChromaColor(previewSelection);

  const activeSkin = skins.find((s) => s.id === selection.skinId);
  const activeChroma = activeSkin?.chromas.find(
    (c) => c.id === selection.chromaId
  );

  const refreshSelection = () => api.getSelection().then(setSelection);

  const handleSelectChroma = async (variantId: number) => {
    // variantId = skinId (base) OU chromaId.
    await api.applySkinId(variantId);
    await refreshSelection();
  };

  // Couche 3 — coachmark on Reroll + AutoRoll, fired the first time a skin was
  // applied: before that, the buttons it points at are disabled.
  const rerollCoach = useCoachmark("rerollCoachSeen", applied);

  // Decouverte du sidecar. Apres rerollCoach et une fois le skin mis : elle
  // garderait sinon la place des l'ouverture de la selection.
  const shouldSuggestCompanion = useCompanionSuggestion(inChampSelect);
  const companionCoach = useCoachmark(
    "companionCoachSeen",
    applied && shouldSuggestCompanion
  );

  const isClientReady = status === "connected";

  if (!isClientReady) {
    return (
      <div className="app">
        <Header status={status} phase={phase} iconId={iconId} />
        <main className="relative flex flex-col items-center px-4 pb-12 pt-7">
          <div className="mx-auto w-full max-w-[720px] px-2 sm:px-4">
            <EmptyState
              icon={<WifiOff className="h-6 w-6" aria-hidden />}
              eyebrow="Standby"
              title={
                <>
                  Waiting for <GradientText>League</GradientText>
                </>
              }
              description="Launch League of Legends. Skin Picker connects by itself."
              status={{
                // `useConnection().status` is `"unknown" | "connected" |
                // "disconnected"` — `"unknown"` is the boot-time state
                // before the first IPC roundtrip resolves, which maps
                // semantically to "we're still looking".
                label:
                  status === "unknown"
                    ? "Looking for the client…"
                    : "Client not detected",
                tone: "warning",
              }}
            />
          </div>
        </main>
      </div>
    );
  }

  // ----- Selection des champions : tout tient sans defiler -----
  // Les actions gardent leur hauteur, le visuel prend ce qui reste.
  if (inChampSelect) {
    return (
      <div className="app">
        <Header status={status} phase={phase} iconId={iconId} />
        <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-3 pb-3 pt-4">
          <SkinPreview
            fill
            selection={selection}
            style={
              chromaColor
                ? {
                    borderColor: chromaColor,
                    boxShadow: `0 30px 120px -20px ${chromaColor}`,
                  }
                : undefined
            }
          >
            <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 bg-gradient-to-t from-black via-black/75 to-transparent px-6 pb-5 pt-16">
              {activeSkin && (
                <div className="min-w-0">
                  <p className="m-0 truncate text-[28px] font-bold leading-[34px] text-white">
                    {activeSkin.name}
                  </p>
                  <p className="m-0 mt-1 text-sm text-white/80">
                    {activeChroma
                      ? extractChromaColor(activeChroma.name)
                      : "Default"}{" "}
                    chroma
                  </p>
                </div>
              )}
              <RollStatus selection={selection} skins={skins} />
            </div>
            <Coachmark
              visible={rerollCoach.visible}
              onDismiss={rerollCoach.dismiss}
              className={COACH_CLASS}
              arrowClassName="hidden"
              title="Don't like the roll?"
              description="Hit Reroll for another, or toggle Auto-roll off to keep the current skin between games."
            />
            <Coachmark
              visible={companionCoach.visible}
              onDismiss={companionCoach.dismiss}
              className={COACH_CLASS}
              arrowClassName="hidden"
              title="Only one screen?"
              description="Dock a small window beside the client during champion select. Turn it on in Settings, under Quick Controls."
            />
          </SkinPreview>

          {/* Hauteur reservee : sans elle, le visuel sauterait a chaque tirage. */}
          <div className="flex min-h-9 items-center gap-3">
            {activeSkin && (
              <>
                <span className="text-sm font-medium text-white/80">
                  Chromas
                </span>
                {activeSkin.chromas.length > 0 ? (
                  <ChromaBalls
                    championId={selection.championId}
                    skinId={selection.skinId}
                    chromas={activeSkin.chromas}
                    currentChromaId={selection.chromaId}
                    onSelect={(id) => void handleSelectChroma(id)}
                    disabled={
                      selection.roll === "kept" || selection.roll === "rolling"
                    }
                  />
                ) : (
                  <span className="text-sm text-muted">
                    You own none for this skin.
                  </span>
                )}
                <div className="ml-auto shrink-0">
                  <InclusionToggle
                    championId={selection.championId}
                    skinId={selection.skinId}
                    chromaId={selection.chromaId}
                  />
                </div>
              </>
            )}
          </div>

          <div className="sticky bottom-3 z-10 flex flex-col gap-3 rounded-3xl border border-white/[0.08] bg-bg/90 p-4 shadow-glass backdrop-blur-xl">
            <RerollActions
              phase={phase}
              status={status}
              selection={selection}
              skins={skins}
              onChanged={refreshSelection}
            />
            <div className="flex flex-wrap items-center gap-3">
              <AutoRollPill />
              <span className="text-sm text-muted">
                {selection.autoRoll === false
                  ? "Your next champion keeps its skin until you roll."
                  : "Your next champion gets a skin by itself."}
              </span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // ----- Connected, between games -----
  return (
    <div className="app">
      <Header status={status} phase={phase} iconId={iconId} />
      <main className="relative flex flex-col items-center px-4 pb-12 pt-7">
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-2 sm:px-4">
          <PreviewCard
            selection={previewSelection}
            chromaColor={chromaColor}
            reduced={!!reduced}
          />
          <RecentSkinsCarousel
            skins={recentSkins}
            onPreviewSkin={handleCarouselPreview}
            isFallback={recentIsFallback}
          />
        </div>
      </main>
    </div>
  );
}

/* ---------- Preview Card subcomponent ---------- */

function PreviewCard({
  selection,
  chromaColor,
  reduced,
}: {
  selection: Selection;
  chromaColor: string | null;
  reduced: boolean;
}) {
  // With a chromaColor, a slow pulse to feel alive; without one, no shadow.
  const shadow = chromaColor
    ? !reduced
      ? {
          boxShadow: [
            `0 30px 100px -20px ${chromaColor}66`,
            `0 30px 140px -20px ${chromaColor}cc`,
            `0 30px 100px -20px ${chromaColor}66`,
          ],
        }
      : { boxShadow: `0 30px 120px -20px ${chromaColor}` }
    : { boxShadow: "0 0 0 transparent" };

  const shadowTransition = !reduced
    ? { duration: 3, repeat: Infinity, ease: "easeInOut" as const }
    : { duration: 0.5 };

  return (
    <motion.div
      animate={shadow}
      transition={shadowTransition}
      style={{
        borderColor: chromaColor || undefined,
        backgroundImage: chromaColor
          ? `radial-gradient(ellipse 120% 80% at 50% -10%, ${chromaColor} 0%, transparent 55%)`
          : undefined,
      }}
      className={cn(
        "relative overflow-hidden rounded-3xl border border-white/[0.08] bg-white/[0.02] p-6 shadow-glass backdrop-blur-xl",
        "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px",
        "before:bg-gradient-to-r before:from-transparent before:via-white/20 before:to-transparent",
        "transition-[border-color] duration-500",
        !chromaColor && "hover:border-white/15"
      )}
    >
      <div className="flex flex-col gap-4">
        <CardHeader
          eyebrow="Preview"
          title={
            <>
              Skin <GradientText>Spotlight</GradientText>
            </>
          }
          trailing={
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 px-3 py-1.5 text-xs font-semibold text-white/85 ring-1 ring-accent/30">
              <span className="h-1.5 w-1.5 animate-pulse-slow rounded-full bg-accent-strong" />
              Standby
            </span>
          }
        />
        <SkinPreview selection={selection} />
      </div>
      {/* Subtle ambient sparkles add life to the idle state. */}
      {!reduced && <StandbyParticles />}
    </motion.div>
  );
}

/* ---------- Standby ambient particles ---------- */

function StandbyParticles() {
  // Static set of positions/delays so React doesn't reshuffle them on every
  // re-render (which would re-trigger Framer animations and feel jittery).
  const sparkles = [
    { top: "12%", left: "18%", delay: 0 },
    { top: "30%", left: "82%", delay: 0.6 },
    { top: "55%", left: "9%", delay: 1.2 },
    { top: "70%", left: "74%", delay: 1.8 },
    { top: "85%", left: "32%", delay: 2.4 },
    { top: "20%", left: "55%", delay: 3.0 },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {sparkles.map((s, i) => (
        <motion.span
          key={i}
          className="absolute h-1 w-1 rounded-full bg-white"
          style={{
            top: s.top,
            left: s.left,
            boxShadow: "0 0 8px rgba(255,255,255,0.85)",
          }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 0.85, 0], scale: [0, 1, 0] }}
          transition={{
            duration: 2.4,
            delay: s.delay,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}
