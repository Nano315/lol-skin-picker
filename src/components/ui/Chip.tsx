import type { ButtonHTMLAttributes, HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const TONES = {
  neutral: "border-white/10 bg-white/5 text-white",
  active: "border-accent/50 bg-accent/20 text-white",
  success: "border-success/40 bg-success/10 text-success",
  warning: "border-warning/40 bg-warning/10 text-warning",
  danger: "border-danger/40 bg-danger/10 text-danger",
};

type ChipProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: keyof typeof TONES;
};

/** Pastille : un etat a lire ou, avec un `onClick`, un choix a cliquer. */
export default function Chip({
  tone = "neutral",
  className,
  ...props
}: ChipProps) {
  const base = cn(
    "inline-flex items-center justify-center rounded-full border",
    TONES[tone]
  );
  if (!props.onClick) {
    return (
      <span
        className={cn(base, "gap-1.5 px-2.5 py-1 text-xs font-medium", className)}
        {...(props as HTMLAttributes<HTMLSpanElement>)}
      />
    );
  }
  return (
    <button
      type="button"
      className={cn(
        base,
        tone === "neutral" && "border-white/35 enabled:hover:bg-white/10",
        "min-h-8 gap-2 px-3 text-sm font-medium transition-colors duration-150",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}
