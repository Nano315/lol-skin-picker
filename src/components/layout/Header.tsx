import {
  useSyncExternalStore,
  type ComponentType,
  type SVGProps,
} from "react";
import { NavLink, useLocation } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Library, Settings as SettingsIcon, User, Users } from "lucide-react";
import fallbackIcon from "/fallback-icon.png?url";
import appIcon from "/icon.ico?url";
import { useReceivedInvites } from "@/features/hooks/useInvitations";
import { SocketConnectionIndicator } from "@/components/common/SocketConnectionIndicator";
import { roomsClient } from "@/features/roomsClient";
import { displayName } from "@/features/utils/displayText";
import { cn } from "@/lib/utils";

type NavItem = {
  to: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
};

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Solo", icon: User },
  { to: "/premade", label: "Premade", icon: Users },
  { to: "/library", label: "Library", icon: Library },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

export default function Header({
  status,
  phase,
  iconId,
}: {
  status: string;
  phase: string;
  iconId: number | null;
}) {
  const location = useLocation();
  const invitations = useReceivedInvites();
  const invitationText =
    invitations.length === 1
      ? `${displayName(invitations[0].fromName)} invites you to their room`
      : `${invitations.length} room invitations`;
  const reduced = useReducedMotion();
  const onPremade = location.pathname === "/premade";
  const roomSize = useSyncExternalStore(
    (onChange) => roomsClient.subscribe(onChange),
    () => roomsClient.getCurrentRoom()?.members.length ?? 0
  );
  // Per-page sr-only document heading so each route has a single H1 that names
  // it, giving screen-reader heading navigation a top-level anchor.
  const activePageLabel =
    NAV_ITEMS.find((item) => item.to === location.pathname)?.label ??
    "Skin Picker";
  const iconUrl = iconId
    ? `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/profile-icons/${iconId}.jpg`
    : fallbackIcon;

  const connectionLabel = () => {
    if (status === "disconnected" || phase === "Unknown")
      return "Not connected to client";
    if (status === "checking") return "Searching for client…";
    return status === "connected" ? "Connected to client" : status;
  };

  const dotColor =
    status === "connected"
      ? "bg-accent-strong"
      : status === "checking"
      ? "bg-amber-400"
      : "bg-red-400";

  return (
    <header className="sticky top-3 z-20 mx-auto mt-3 flex w-[min(1200px,calc(100%-2rem))] items-center justify-between gap-4 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 shadow-glass backdrop-blur-xl">
      <h1 className="sr-only">{activePageLabel}</h1>
      {/* Left: brand + nav */}
      <div className="flex items-center gap-5">
        <div className="flex items-center gap-2.5 pl-1">
          <img
            src={appIcon}
            alt=""
            aria-hidden
            className="h-7 w-7 shrink-0 rounded-lg object-contain drop-shadow-[0_4px_14px_rgba(139,92,246,0.45)]"
          />
          <span className="text-base font-bold tracking-tight text-white">
            Skin{" "}
            <span className="bg-gradient-to-r from-white to-accent-strong bg-clip-text text-transparent">
              Picker
            </span>
          </span>
        </div>

        <nav className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "relative rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-200",
                    isActive
                      ? "text-white"
                      : "text-ink/70 hover:text-white"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        className="absolute inset-0 rounded-full border border-accent/50 bg-gradient-to-br from-accent/15 to-accent-strong/10"
                        transition={
                          reduced
                            ? { duration: 0 }
                            : { type: "spring", stiffness: 380, damping: 32 }
                        }
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5" aria-hidden />
                      <span>
                        {item.label}
                        {item.to === "/premade" && roomSize > 0 && (
                          <>
                            {` · ${roomSize}`}
                            <span className="sr-only"> in your room</span>
                          </>
                        )}
                      </span>
                    </span>
                    {item.to === "/premade" && invitations.length > 0 && (
                      <span
                        title={invitationText}
                        className="absolute -right-1.5 -top-1.5 z-20 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white ring-2 ring-bg"
                      >
                        <span aria-hidden>{invitations.length}</span>
                        <span className="sr-only">{invitationText}</span>
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Right: connection + avatar */}
      <div className="flex items-center gap-3">
        {/* La page Premade l'ecrit deja en toutes lettres. */}
        {status === "connected" && !onPremade && <SocketConnectionIndicator />}
        <div className="hidden items-center gap-2 rounded-full border border-white/[0.06] bg-white/[0.03] px-3 py-1.5 text-xs text-ink/80 sm:flex">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              dotColor,
              status === "connected" && "animate-pulse-slow"
            )}
          />
          <span className="capitalize">{connectionLabel()}</span>
        </div>
        {iconUrl && (
          <img
            src={iconUrl}
            alt="summoner"
            className="h-9 w-9 rounded-full border border-white/10 object-cover shadow-glass"
          />
        )}
      </div>
    </header>
  );
}
