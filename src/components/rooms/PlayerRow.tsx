import type { CSSProperties, ReactNode } from "react";
import {
  Check,
  Crown,
  Hourglass,
  Info,
  Loader2,
  Lock,
  WifiOff,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const STATES: Record<
  Exclude<CompanionRoomMember["status"], "idle">,
  { label: string; icon: LucideIcon; className?: string }
> = {
  choosing: { label: "Choosing…", icon: Hourglass },
  loading: { label: "Loading skins…", icon: Loader2, className: "animate-spin" },
  ready: { label: "Ready", icon: Check, className: "text-emerald-300" },
  "no-skin": { label: "No skin for this champion", icon: Info },
  away: { label: "Reconnecting…", icon: WifiOff, className: "text-amber-300" },
};

type PlayerRowProps = {
  player: CompanionRoomMember;
  image?: ReactNode;
  /** Sous le nom. */
  detail?: string;
  /** Remplace l'etat ecrit : le joueur de cette fenetre a mieux (`RollStatus`). */
  state?: ReactNode;
  /** Actions, au bout de la ligne. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
};

/** Un joueur de la room et ou il en est. La meme ligne dans la fenetre et dans le sidecar. */
export function PlayerRow({
  player,
  image,
  detail,
  state,
  children,
  className,
  style,
}: PlayerRowProps) {
  const current = player.status === "idle" ? null : STATES[player.status];

  return (
    <li className={cn("flex items-center gap-2", className)} style={style}>
      {image}
      <div className="min-w-0 flex-1">
        <p className="m-0 flex items-center gap-1.5 font-semibold text-white">
          <span className="truncate" title={player.name}>
            {player.name}
          </span>
          {player.isSelf && (
            <span className="shrink-0 font-normal text-white/75">(you)</span>
          )}
          {player.isOwner && (
            <Mark icon={Crown} label="Room owner" className="text-amber-200" />
          )}
          {player.lockedSkin && (
            <Mark icon={Lock} label="Keeps this skin" className="text-accent-light" />
          )}
        </p>
        {detail && (
          <p className="m-0 truncate text-sm text-white/75">{detail}</p>
        )}
      </div>
      {state ??
        (current && (
          <span className="flex shrink-0 items-center gap-1.5 text-white/90">
            <current.icon
              className={cn("h-[1.15em] w-[1.15em]", current.className)}
              aria-hidden
            />
            {current.label}
          </span>
        ))}
      {children}
    </li>
  );
}

function Mark({
  icon: Icon,
  label,
  className,
}: {
  icon: LucideIcon;
  label: string;
  className: string;
}) {
  return (
    <span title={label} className={cn("shrink-0", className)}>
      <Icon className="h-[1em] w-[1em]" aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}
