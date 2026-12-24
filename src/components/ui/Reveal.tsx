import { motion, useReducedMotion } from "framer-motion";
import { ReactNode } from "react";
import { useGameflow } from "@/features/hooks/useGameflow";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

/**
 * Entrance animation wrapper. Respects prefers-reduced-motion, and stays still
 * during champion select: the player is on a timer. Only `y` moves: a fading
 * card would let the background through its blur.
 */
export default function Reveal({
  children,
  className,
  delay = 0,
}: RevealProps) {
  const reduced = useReducedMotion();
  const inChampSelect = useGameflow() === "ChampSelect";

  return (
    <motion.div
      initial={reduced || inChampSelect ? false : { y: 24 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.2, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
