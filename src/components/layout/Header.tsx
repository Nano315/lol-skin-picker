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
import { Chip, GradientText } from "@/components/ui";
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
  iconId,
}: {
  status: "unknown" | "connected" | "disconnected";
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

  const league = {
    connected: { label: "League ready", dot: "bg-success" },
    unknown: { label: "Looking for League…", dot: "bg-warning" },
    disconnected: { label: "League closed", dot: "bg-warning" },
  }[status];

  return (
    <header className="glass sticky top-3 z-20 mx-auto mt-3 flex w-full max-w-[1200px] items-center justify-between gap-4 rounded-full px-4 py-2.5">
      <h1 className="sr-only">{activePageLabel}</h1>
      {/* Left: brand + nav */}
      <div className="flex items-center gap-5">
        <div className="flex items-center gap-2.5 pl-1">
          <img
            src={appIcon}
            alt=""
            aria-hidden
            className="h-7 w-7 shrink-0 rounded-lg object-contain shadow-accent-glow"
          />
          <span className="text-base font-bold text-white">
            Skin <GradientText>Picker</GradientText>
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
                    "relative rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors duration-150",
                    isActive ? "text-white" : "text-muted hover:text-white"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        className="absolute inset-0 rounded-full border border-accent/50 bg-accent/20"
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
                        className="absolute -right-1.5 -top-1.5 z-20 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-xs font-bold text-bg ring-2 ring-bg"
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
        <Chip className="max-sm:hidden">
          <span className={cn("h-1.5 w-1.5 rounded-full", league.dot)} />
          {league.label}
        </Chip>
        {iconUrl && (
          <img
            src={iconUrl}
            alt="summoner"
            className="h-9 w-9 rounded-full border border-white/10 object-cover"
          />
        )}
      </div>
    </header>
  );
}
