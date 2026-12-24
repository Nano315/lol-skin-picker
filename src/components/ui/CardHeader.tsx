import type { ReactNode } from "react";

type CardHeaderProps = {
  /** Main title — accepts rich nodes so callers can drop in GradientText etc. */
  title: ReactNode;
  /** Optional trailing slot, right-aligned (badge, action button, pill...). */
  trailing?: ReactNode;
};

/** Titre d'une carte, le meme sur toutes les pages. */
export default function CardHeader({ title, trailing }: CardHeaderProps) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <h2 className="m-0 min-w-0 text-xl font-bold text-white">{title}</h2>
      {trailing}
    </div>
  );
}
