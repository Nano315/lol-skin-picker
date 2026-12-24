import Header from "@/components/layout/Header";
import ChromaBalls from "@/components/skin/ChromaBalls";
import InclusionToggle from "@/components/skin/InclusionToggle";
import RollStatus from "@/components/skin/RollStatus";
import SkinPreview from "@/components/skin/SkinPreview";
import RerollActions from "@/components/controls/RerollActions";
import AutoRollPill from "@/components/controls/AutoRollPill";
import { Coachmark } from "@/components/coachmark/Coachmark";

import { extractChromaColor } from "@/features/utils/displayText";
import { useConnection } from "@/features/hooks/useConnection";
import { useGameflow } from "@/features/hooks/useGameflow";
import { useOwnedSkins } from "@/features/hooks/useOwnedSkins";
import { useSelection } from "@/features/hooks/useSelection";
import { useChromaColor } from "@/features/hooks/useChromaColor";
import { useCoachmark } from "@/features/onboarding/useCoachmark";
import { useCompanionSuggestion } from "@/features/companion/useCompanionSuggestion";
import { api, companionApi } from "@/features/api";
import WaitingScreen from "./WaitingScreen";

/** En haut du visuel : ni sur le nom du skin, ni sur son etat, ni sur les actions. */
const COACH_CLASS = "absolute right-3 top-3 bg-bg";

export default function Solo() {
  const { status, iconId } = useConnection();
  const phase = useGameflow();
  const skins = useOwnedSkins();
  const [selection, setSelection] = useSelection();

  const inChampSelect = phase === "ChampSelect";
  const applied = inChampSelect && selection.roll === "applied";

  const chromaColor = useChromaColor(selection);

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

  const connected = status === "connected";

  // ----- Selection des champions : tout tient sans defiler -----
  // Les actions gardent leur hauteur, le visuel prend ce qui reste.
  if (connected && inChampSelect) {
    return (
      <div className="app">
        <Header status={status} iconId={iconId} />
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
              description="During champion select, swap this window for a small one beside League. You can undo it in Settings."
              ctaLabel="Not now"
              action={{
                label: "Turn it on",
                onClick: () => {
                  void companionCoach.dismiss();
                  void companionApi.setEnabled(true).catch(() => {});
                },
              }}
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

  return (
    <div className="app">
      <Header status={status} iconId={iconId} />
      <WaitingScreen
        connected={connected}
        autoRoll={selection.autoRoll !== false}
      />
    </div>
  );
}
