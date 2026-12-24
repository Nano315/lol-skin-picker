import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/** Carte de verre. La surface est la classe `glass` de `base.css`. */
export default function GlassCard({
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("glass p-6", className)} {...rest} />;
}
