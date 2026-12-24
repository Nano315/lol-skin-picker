import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

type ToggleProps = {
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
  /** Accessible label (required for screen readers since the Toggle has no visible text). */
  "aria-label"?: string;
  /** Optional id forwarded to the underlying button for <label htmlFor> associations. */
  id?: string;
};

/**
 * iOS-style animated switch. Framer Motion drives the thumb spring, Tailwind
 * handles the on/off track tint. Respects prefers-reduced-motion.
 *
 * Dessin de 48×26, zone cliquable de 32 px de haut (`after`).
 */
export default function Toggle({
  checked,
  onChange,
  disabled = false,
  id,
  "aria-label": ariaLabel,
}: ToggleProps) {
  const reduced = useReducedMotion();

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-[26px] w-12 shrink-0 items-center rounded-full border transition-colors duration-150 after:absolute after:-inset-1",
        "disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "border-white/35 bg-accent" : "border-white/35 bg-white/10"
      )}
    >
      <motion.span
        aria-hidden
        layout
        initial={false}
        animate={{ x: checked ? 24 : 4 }}
        transition={
          reduced
            ? { duration: 0 }
            : { type: "spring", stiffness: 600, damping: 34 }
        }
        className="block h-[18px] w-[18px] rounded-full bg-white shadow-md"
      />
    </button>
  );
}
