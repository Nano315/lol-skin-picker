/**
 * One-click "I don't want to roll into this one again", for the skin on
 * screen. With a chroma applied, the chroma and the whole skin are two
 * different choices, so each gets its own button.
 *
 * Granular control across all skins/chromas of a champion lives on the
 * Library page.
 */

import { Ban } from "lucide-react";
import { Button } from "@/components/ui";
import { api } from "@/features/api";
import { useExclusions } from "@/features/exclusions/useExclusions";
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
  const exclusions = useExclusions();
  const { state, hydrated, markCompleted } = useOnboarding();
  const { showToast } = useToast();

  const isExcluded = (id: number) => !!exclusions?.[championId]?.includes(id);
  const targets =
    chromaId && !isExcluded(skinId)
      ? [
          {
            id: chromaId,
            label: isExcluded(chromaId)
              ? "Allow this chroma again"
              : "Exclude this chroma",
          },
          { id: skinId, label: "Exclude the whole skin" },
        ]
      : [
          {
            id: skinId,
            label: isExcluded(skinId)
              ? "Allow this skin again"
              : "Exclude this skin",
          },
        ];

  // Couche 3 — first time the user EXCLUDES a skin/chroma, fire a one-shot
  // toast that points them to the Library page where they can manage the
  // full exclusion list. Shown once per install (post welcome flow), then
  // muted forever — repeat clicks should feel snappy without a teaching
  // moment every time.
  const toggle = (id: number) => {
    const willExclude = !isExcluded(id);
    void api.setExcluded(championId, id, willExclude);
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
    <div className="flex flex-wrap justify-end gap-2">
      {targets.map(({ id, label }) => {
        const excluded = isExcluded(id);
        return (
          <Button
            key={id}
            variant="secondary"
            size="sm"
            onClick={() => toggle(id)}
            disabled={!exclusions}
            icon={<Ban className="h-4 w-4" aria-hidden />}
            title={
              excluded
                ? "Rolls and team themes can pick it again"
                : "Rolls and team themes won't pick it anymore"
            }
            className={cn(
              "min-h-9",
              excluded && "border-rose-300/40 bg-rose-300/15 text-rose-300"
            )}
          >
            {label}
          </Button>
        );
      })}
    </div>
  );
}
