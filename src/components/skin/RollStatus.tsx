import {
  Check,
  CirclePause,
  EyeOff,
  Hourglass,
  Info,
  Loader2,
  Lock,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui";
import { api } from "@/features/api";
import { rollSentence } from "@/features/utils/rollSentence";
import { cn } from "@/lib/utils";
import type { OwnedSkin, RollState, Selection } from "@/features/types";

const ICONS: Record<RollState, LucideIcon> = {
  waiting: Hourglass,
  hidden: EyeOff,
  rolling: Loader2,
  applied: Check,
  "nothing-to-roll": Info,
  refused: TriangleAlert,
  paused: CirclePause,
  kept: Lock,
};

type RollStatusProps = {
  selection: Selection;
  skins: OwnedSkin[];
  shortcut?: string | null;
  className?: string;
};

/** La meme phrase d'etat dans Solo, Premade et le sidecar. */
export default function RollStatus({
  selection,
  skins,
  shortcut = "Space",
  className,
}: RollStatusProps) {
  const { roll, refusedSkinId } = selection;
  const Icon = roll && ICONS[roll];

  return (
    <div
      role="status"
      className={cn(
        "flex min-h-6 flex-wrap items-center gap-x-3 gap-y-2 text-base font-semibold text-white",
        className
      )}
    >
      <span>
        {Icon && (
          <Icon
            className={cn(
              "mr-2 inline h-[1.25em] w-[1.25em] align-[-0.25em]",
              roll === "rolling" && "animate-spin",
              roll === "applied" && "text-emerald-300",
              roll === "refused" && "text-amber-300"
            )}
            aria-hidden
          />
        )}
        {rollSentence(selection, skins, shortcut)}
      </span>
      {roll === "refused" && !!refusedSkinId && (
        <Button
          variant="secondary"
          size="sm"
          className="min-h-8 shrink-0"
          onClick={() => void api.applySkinId(refusedSkinId)}
        >
          Try again
        </Button>
      )}
    </div>
  );
}
