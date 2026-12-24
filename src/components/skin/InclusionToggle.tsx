/**
 * Quick toggle to exclude/include the currently displayed skin or chroma
 * from the random pool. Operates on the current variant: when a chroma is
 * applied we target the chroma id, otherwise we target the base skin id.
 *
 * Granular control across all skins/chromas of a champion lives on the
 * Library page; this is a one-click shortcut for "I don't want to roll into
 * this one again."
 */

import { Ban } from "lucide-react";
import { Button } from "@/components/ui";
import { useChampionExclusions } from "@/features/exclusions/useExclusions";
import { useOnboarding } from "@/features/onboarding/useOnboarding";
import { useToast } from "@/features/hooks/useToast";
import { cn } from "@/lib/utils";

interface InclusionToggleProps {
  championId: number;
  skinId: number;
  chromaId: number;
}

export default function InclusionToggle({
  championId,
  skinId,
  chromaId,
}: InclusionToggleProps) {
  const { isExcluded, toggle, loading } = useChampionExclusions(championId);
  const { state, hydrated, markCompleted } = useOnboarding();
  const { showToast } = useToast();
  const targetId = chromaId || skinId;
  const excluded = isExcluded(targetId);
  const target = chromaId ? "chroma" : "skin";

  // Couche 3 — first time the user EXCLUDES a skin/chroma, fire a one-shot
  // toast that points them to the Library page where they can manage the
  // full exclusion list. Shown once per install (post welcome flow), then
  // muted forever — repeat clicks should feel snappy without a teaching
  // moment every time.
  const handleClick = () => {
    const willExclude = !excluded;
    void toggle(targetId);
    if (
      willExclude &&
      hydrated &&
      state.welcomeCompleted &&
      !state.exclusionToastSeen
    ) {
      showToast({
        type: "info",
        message: "Excluded from rolls — manage every skin from the Library tab.",
        duration: 5000,
      });
      void markCompleted("exclusionToastSeen");
    }
  };

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={handleClick}
      disabled={loading}
      icon={<Ban className="h-4 w-4" aria-hidden />}
      title={
        excluded
          ? `Auto-roll and Reroll can pick this ${target} again`
          : `Auto-roll and Reroll won't pick this ${target} anymore`
      }
      className={cn(
        "min-h-9",
        excluded && "border-rose-300/40 bg-rose-300/15 text-rose-300"
      )}
    >
      {excluded ? `Allow this ${target} again` : `Exclude this ${target}`}
    </Button>
  );
}
