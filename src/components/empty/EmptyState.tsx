import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { GlassCard } from "@/components/ui";

type EmptyStateProps = {
  /** Icone de 24 px. */
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  /** Rare : la plupart de ces etats se debloquent dans LoL, pas ici. */
  action?: ReactNode;
};

/** Rien a montrer pour l'instant : ce que l'app attend, et la suite. */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    >
      <GlassCard
        hover={false}
        className="flex flex-col items-center gap-4 px-6 py-10 text-center sm:px-10 sm:py-14"
      >
        <span
          className="inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-accent-strong to-accent text-white shadow-accent-glow ring-1 ring-white/20"
          aria-hidden
        >
          {icon}
        </span>
        <h2 className="m-0 text-2xl font-bold leading-tight text-white">
          {title}
        </h2>
        {description && (
          <p className="m-0 max-w-[480px] text-sm leading-relaxed text-white/75">
            {description}
          </p>
        )}
        {action}
      </GlassCard>
    </motion.div>
  );
}
