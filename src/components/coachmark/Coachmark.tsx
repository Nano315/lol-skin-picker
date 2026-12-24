/**
 * Coachmark — small callout for one-shot couche-3 hints (Reroll, Companion).
 * The parent decides where it sits, via `className`.
 *
 * Dismissal: click "Got it" → `onDismiss`. Parents can also wire a target
 * click to `onDismiss` so the coachmark disappears when the user does the
 * thing it was teaching them.
 */

import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

interface Props {
  visible: boolean;
  onDismiss: () => void;
  /** Short attention-grabber, ~3-5 words. */
  title: string;
  /** Supporting copy, ~1-2 lines. */
  description: ReactNode;
  className?: string;
  /** Override dismiss-button label. Defaults to "Got it". */
  ctaLabel?: string;
  /** Does what the callout suggests, without a trip to Settings. */
  action?: { label: string; onClick: () => void };
}

export function Coachmark({
  visible,
  onDismiss,
  title,
  description,
  className,
  ctaLabel = "Got it",
  action,
}: Props) {
  const reduced = useReducedMotion();

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label={title}
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 6 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            // `w-[280px]` is intentional, not `max-w-[280px]`: under a narrow
            // parent, an absolutely-positioned callout would shrink to the
            // width of its longest word.
            "glass z-20 w-[280px] bg-bg/95 p-4",
            className
          )}
        >
          <div className="text-base font-semibold text-white">{title}</div>
          <p className="m-0 mt-1.5 text-sm text-muted">{description}</p>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onDismiss}>
              {ctaLabel}
            </Button>
            {action && (
              <Button size="sm" onClick={action.onClick}>
                {action.label}
              </Button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
