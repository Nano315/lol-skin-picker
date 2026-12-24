import { forwardRef, ReactNode, ButtonHTMLAttributes } from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

type NativeProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  keyof HTMLMotionProps<"button">
>;

type ButtonProps = NativeProps &
  Pick<
    HTMLMotionProps<"button">,
    "onClick" | "type" | "disabled" | "title" | "autoFocus"
  > & {
    variant?: Variant;
    size?: Size;
    loading?: boolean;
    icon?: ReactNode;
    children?: ReactNode;
    className?: string;
  };

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "shine bg-accent-cta text-white shadow-accent-glow ring-1 ring-white/20 enabled:hover:shadow-accent-glow-strong",
  secondary:
    "border border-white/35 bg-white/5 text-white enabled:hover:bg-white/10",
  ghost: "text-muted enabled:hover:bg-white/10 enabled:hover:text-white",
  danger: "shine bg-danger-cta text-white shadow-danger-glow ring-1 ring-white/20",
};

/** 32 px au moins : en dessous, on clique a cote. `lg` : l'action principale. */
const SIZE_CLASSES: Record<Size, string> = {
  sm: "min-h-8 px-3 py-1 text-sm gap-1.5",
  md: "min-h-10 px-5 py-2 text-sm gap-2",
  lg: "min-h-12 px-7 py-3 text-base gap-2.5",
  icon: "h-8 w-8 shrink-0",
};

/**
 * Le bouton de l'app. Uses framer-motion for consistent micro-interactions
 * (y:-2 hover, scale:0.98 tap), degrades gracefully with
 * prefers-reduced-motion.
 */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    icon,
    children,
    className,
    disabled,
    ...rest
  },
  ref
) {
  const reduced = useReducedMotion();
  const isDisabled = disabled || loading;

  const hoverAnim = reduced || isDisabled ? undefined : { y: -2 };
  const tapAnim = reduced || isDisabled ? undefined : { y: 0, scale: 0.98 };

  return (
    <motion.button
      ref={ref}
      type="button"
      whileHover={hoverAnim}
      whileTap={tapAnim}
      transition={{ type: "spring", stiffness: 400, damping: 24 }}
      disabled={isDisabled}
      className={cn(
        "inline-flex items-center justify-center rounded-full font-semibold",
        "transition-[color,background-color,border-color,box-shadow] duration-150",
        "disabled:cursor-not-allowed disabled:opacity-50",
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        icon
      )}
      {children && <span className="relative z-10">{children}</span>}
    </motion.button>
  );
});

export default Button;
