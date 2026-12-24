import { useEffect, useState, useCallback } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  CheckCircle2,
  XCircle,
  Info,
  AlertTriangle,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import Button from "./Button";

export type ToastType = "success" | "error" | "info" | "warning";

interface ToastProps {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
  onDismiss: (id: string) => void;
}

const VARIANTS: Record<
  ToastType,
  { icon: LucideIcon; border: string; iconColor: string }
> = {
  success: {
    icon: CheckCircle2,
    border: "border-success/40",
    iconColor: "text-success",
  },
  error: {
    icon: XCircle,
    border: "border-danger/40",
    iconColor: "text-danger",
  },
  info: {
    icon: Info,
    border: "border-accent/50",
    iconColor: "text-accent-light",
  },
  warning: {
    icon: AlertTriangle,
    border: "border-warning/40",
    iconColor: "text-warning",
  },
};

/**
 * Glass toast card. Hovering pauses auto-dismiss. Framer Motion handles
 * slide-in/out from under the header; respects reduced-motion.
 */
export function Toast({
  id,
  type,
  message,
  duration = 5000,
  onDismiss,
}: ToastProps) {
  const reduced = useReducedMotion();
  const [isExiting, setIsExiting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const variant = VARIANTS[type];
  const Icon = variant.icon;

  const handleDismiss = useCallback(() => {
    setIsExiting(true);
    // Wait for exit animation to complete before removing from the stack.
    setTimeout(() => {
      onDismiss(id);
    }, 240);
  }, [id, onDismiss]);

  useEffect(() => {
    if (isPaused || duration <= 0) return;
    const timer = setTimeout(() => {
      handleDismiss();
    }, duration);
    return () => clearTimeout(timer);
  }, [duration, isPaused, handleDismiss]);

  return (
    <motion.div
      layout
      initial={reduced ? false : { opacity: 0, y: -16, scale: 0.96 }}
      animate={
        isExiting
          ? { opacity: 0, y: -16, scale: 0.96 }
          : { opacity: 1, y: 0, scale: 1 }
      }
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      role="alert"
      aria-live="polite"
      className={cn(
        "glass pointer-events-auto flex items-center gap-3 bg-bg/95 py-2.5 pl-4 pr-2.5",
        variant.border
      )}
    >
      <Icon
        className={cn("h-5 w-5 shrink-0", variant.iconColor)}
        aria-hidden
      />
      <span className="flex-1 text-sm font-medium text-white">{message}</span>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleDismiss}
        aria-label="Dismiss notification"
        icon={<X className="h-4 w-4" aria-hidden />}
      />
    </motion.div>
  );
}
