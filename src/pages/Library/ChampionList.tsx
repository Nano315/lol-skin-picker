import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Search,
  RotateCcw,
  Trophy,
  SlidersHorizontal,
  Palette,
} from "lucide-react";
import { Button, Chip, GlassCard } from "@/components/ui";
import { formatMastery } from "@/features/utils/displayText";
import { cn } from "@/lib/utils";
import type { OwnedChampion } from "@/features/championLibrary/useChampionLibrary";

type SortMode = "mastery" | "skins" | "name";

const SORT_OPTIONS: { id: SortMode; label: string }[] = [
  { id: "mastery", label: "Mastery" },
  { id: "skins", label: "Skins" },
  { id: "name", label: "A–Z" },
];

interface Props {
  champions: OwnedChampion[];
  exclusionsByChampion: Record<number, number[]>;
  selectedId: number | null;
  onSelect: (id: number) => void;
  /** Le joueur a choisi un champion, au contraire de la selection automatique. */
  onOpen: () => void;
  loading: boolean;
  failed: boolean;
  onRefresh: () => Promise<void> | void;
}

const ICON_BASE =
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons";

export function ChampionList({
  champions,
  exclusionsByChampion,
  selectedId,
  onSelect,
  onOpen,
  loading,
  failed,
  onRefresh,
}: Props) {
  const reduced = useReducedMotion();
  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<SortMode>("mastery");

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? champions.filter(
          (c) =>
            c.name.toLowerCase().includes(q) ||
            c.alias.toLowerCase().includes(q)
        )
      : champions;

    return [...filtered].sort((a, b) => {
      if (sortMode === "mastery") {
        if (b.mastery !== a.mastery) return b.mastery - a.mastery;
        return a.name.localeCompare(b.name);
      }
      if (sortMode === "skins") {
        if (b.skinCount !== a.skinCount) return b.skinCount - a.skinCount;
        return a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [champions, search, sortMode]);

  // Auto-select the first visible champion on initial load (best discoverability —
  // users immediately see what the detail panel looks like). Only fires while
  // selectedId is null so the user keeps control once they pick something.
  useEffect(() => {
    if (selectedId === null && visible.length > 0) {
      onSelect(visible[0].id);
    }
  }, [selectedId, visible, onSelect]);

  // Un seul arret de Tab pour toute la liste. Les fleches n'y deplacent que le
  // focus : charger chaque champion au passage inonderait LoL de requetes.
  const [focusedId, setFocusedId] = useState<number | null>(null);
  const tabStop =
    [focusedId, selectedId].find((id) => visible.some((c) => c.id === id)) ??
    visible[0]?.id;

  const moveFocus = (e: KeyboardEvent<HTMLUListElement>) => {
    const rows = [...e.currentTarget.querySelectorAll("button")];
    const current = rows.findIndex((row) => row === document.activeElement);
    const targets: Record<string, number | undefined> = {
      ArrowDown: current + 1,
      ArrowUp: current - 1,
      Home: 0,
      End: rows.length - 1,
    };
    const target = targets[e.key];
    if (target === undefined) return;
    e.preventDefault();
    rows[target]?.focus();
  };

  return (
    <GlassCard className="flex h-full max-h-[calc(100vh-104px)] min-h-[calc(100vh-160px)] flex-col gap-3 p-4 lg:sticky lg:top-[88px]">
      {/* Search */}
      <label className="relative block">
        <span className="sr-only">Search champion</span>
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search champion…"
          className="field w-full pl-9 pr-3"
        />
      </label>

      {/* Sort + refresh row */}
      <div className="flex items-center gap-2">
        <span id="library-sort" className="text-xs text-muted">
          Sort by
        </span>
        <div
          role="group"
          aria-labelledby="library-sort"
          className="flex items-center rounded-full border border-white/10 bg-white/5 p-0.5"
        >
          {SORT_OPTIONS.map((opt) => {
            const active = sortMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortMode(opt.id)}
                aria-pressed={active}
                className={cn(
                  "relative min-h-8 rounded-full px-3 text-sm font-medium transition-colors duration-150",
                  active ? "text-white" : "text-muted hover:text-white"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="library-sort-pill"
                    className="absolute inset-0 rounded-full border border-accent/50 bg-accent/20"
                    transition={
                      reduced
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 380, damping: 32 }
                    }
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => void onRefresh()}
          loading={loading}
          title="Refresh from client"
          aria-label="Refresh from client"
          className="ml-auto"
          icon={<RotateCcw className="h-4 w-4" aria-hidden />}
        />
      </div>

      {failed && (
        <p role="alert" className="m-0 text-xs text-warning">
          Couldn&apos;t refresh. This is your last list.
        </p>
      )}

      {/* List */}
      <div className="-mx-1 flex-1 overflow-y-auto pr-1">
        {loading && visible.length === 0 ? (
          <ListSkeleton />
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
            <p className="m-0 text-sm text-muted">
              {search ? "No champion matches." : "No owned champions found."}
            </p>
          </div>
        ) : (
          <ul
            aria-label="Champions"
            onKeyDown={moveFocus}
            className="m-0 flex list-none flex-col gap-1 p-0"
          >
            {visible.map((c) => {
              const exclusionCount =
                exclusionsByChampion[c.id]?.length ?? 0;
              const active = c.id === selectedId;
              return (
                <li
                  key={c.id}
                  className="[contain-intrinsic-size:auto_58px] [content-visibility:auto]"
                >
                  <ChampionRow
                    champion={c}
                    active={active}
                    exclusionCount={exclusionCount}
                    tabIndex={c.id === tabStop ? 0 : -1}
                    onFocus={() => setFocusedId(c.id)}
                    onClick={() => {
                      onSelect(c.id);
                      onOpen();
                    }}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </GlassCard>
  );
}

function ChampionRow({
  champion,
  active,
  exclusionCount,
  tabIndex,
  onFocus,
  onClick,
}: {
  champion: OwnedChampion;
  active: boolean;
  exclusionCount: number;
  tabIndex: number;
  onFocus: () => void;
  onClick: () => void;
}) {
  const iconUrl = `${ICON_BASE}/${champion.id}.png`;
  return (
    <button
      type="button"
      tabIndex={tabIndex}
      onFocus={onFocus}
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={cn(
        // Anneau de focus vers l'interieur : `content-visibility` coupe ce qui
        // depasse de la ligne.
        "flex w-full items-center gap-3 rounded-2xl border px-2.5 py-2 text-left transition-colors duration-150 focus-visible:-outline-offset-2",
        active
          ? "border-accent/50 bg-accent/20"
          : "border-white/10 bg-white/5 hover:bg-white/10"
      )}
    >
      <img
        src={iconUrl}
        alt=""
        aria-hidden
        loading="lazy"
        className="h-10 w-10 shrink-0 rounded-lg border border-white/10 object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-sm font-semibold text-white">
          {champion.name}
        </span>
        <span className="flex items-center gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Trophy className="h-3 w-3" aria-hidden />
            {formatMastery(champion.mastery)}
          </span>
          <span aria-hidden>•</span>
          <span className="inline-flex items-center gap-1">
            <Palette className="h-3 w-3" aria-hidden />
            {champion.skinCount}
          </span>
        </span>
      </div>
      {exclusionCount > 0 && (
        <Chip title={`${exclusionCount} excluded`}>
          <SlidersHorizontal className="h-3 w-3" aria-hidden />
          {exclusionCount}
        </Chip>
      )}
    </button>
  );
}

function ListSkeleton() {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {Array.from({ length: 8 }).map((_, i) => (
        <li
          key={i}
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5"
        >
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-lg bg-white/5" />
          <div className="flex flex-1 flex-col gap-1.5">
            <div className="h-3 w-24 animate-pulse rounded-full bg-white/5" />
            <div className="h-2 w-16 animate-pulse rounded-full bg-white/5" />
          </div>
        </li>
      ))}
    </ul>
  );
}
