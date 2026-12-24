import { cn } from "@/lib/utils";

/** Touche de raccourci, dans son bouton. `aria-keyshortcuts` la dit deja. */
export default function Kbd({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  return (
    <kbd
      aria-hidden
      className={cn(
        "whitespace-nowrap rounded-lg bg-black/25 px-1.5 py-0.5 font-sans text-xs font-semibold text-white ring-1 ring-white/20",
        className
      )}
    >
      {children}
    </kbd>
  );
}
