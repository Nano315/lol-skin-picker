import { ReactNode } from "react";

/** Mot mis en valeur dans un titre : degrade du blanc au violet. */
export default function GradientText({ children }: { children: ReactNode }) {
  return (
    <span className="bg-gradient-to-br from-white via-white to-accent-strong bg-clip-text text-transparent">
      {children}
    </span>
  );
}
