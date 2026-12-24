import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ChevronDown, ChevronUp, RotateCcw, Trophy } from "lucide-react";
import {
  GlassCard,
  Reveal,
  GradientText,
  Button,
  Toggle,
} from "@/components/ui";
import {
  useChampionSkins,
  type OwnedChampion,
  type OwnedSkin,
} from "@/features/championLibrary/useChampionLibrary";
import { api } from "@/features/api";
import { extractChromaColor } from "@/features/utils/displayText";
import { championArtUrl, skinIndexOf } from "@/features/utils/championArt";
import { cn } from "@/lib/utils";
import { rollPool } from "../../../electron/utils/rollPool";

interface Props {
  champion: OwnedChampion;
  excluded: number[];
}

export function ChampionDetail({ champion, excluded }: Props) {
  const { skins, failed, retry } = useChampionSkins(champion.id);
  /** Ce que "Reset" vient d'effacer, jusqu'au prochain changement. */
  const [undo, setUndo] = useState<number[] | null>(null);

  const [includeDefault, setIncludeDefault] = useState(false);
  useEffect(() => {
    void api.getIncludeDefault().then(setIncludeDefault);
  }, []);

  const isExcluded = (id: number) => excluded.includes(id);
  const pool = rollPool(skins ?? [], excluded, includeDefault);

  const toggle = (id: number) => {
    setUndo(null);
    void api.setExcluded(champion.id, id, !isExcluded(id));
  };
  const setMany = (ids: number[], exclude: boolean) => {
    setUndo(null);
    void api.bulkSetExcluded(champion.id, ids, exclude);
  };
  const reset = () => {
    setUndo(excluded);
    void api.clearExclusions(champion.id);
  };

  return (
    <div className="flex flex-col gap-4">
      <Reveal delay={0}>
        <ChampionHeader
          champion={champion}
          eligible={skins && `${pool.length} / ${skins.length} skins eligible`}
          onReset={excluded.length ? reset : undefined}
          onUndo={undo ? () => setMany(undo, true) : undefined}
        />
      </Reveal>

      <Reveal delay={0.06}>
        <GlassCard className="flex flex-col gap-3">
          {failed ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center gap-3 py-10 text-center"
            >
              <p className="m-0 text-sm text-white">
                Couldn&apos;t load {champion.name}&apos;s skins.
              </p>
              <Button variant="secondary" size="sm" onClick={retry}>
                Try again
              </Button>
            </div>
          ) : !skins ? (
            <SkinSkeleton />
          ) : skins.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
              <p className="m-0 text-sm text-white/55">
                No skins owned for this champion.
              </p>
            </div>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {skins.map((skin) => (
                <li key={skin.id}>
                  <SkinRow
                    skin={skin}
                    championAlias={champion.alias}
                    offByDefault={skin.id % 1000 === 0 && !includeDefault}
                    inPool={pool.some((s) => s.id === skin.id)}
                    isExcluded={isExcluded}
                    onToggle={toggle}
                    onSetMany={setMany}
                  />
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </Reveal>
    </div>
  );
}

function ChampionHeader({
  champion,
  eligible,
  onReset,
  onUndo,
}: {
  champion: OwnedChampion;
  eligible: string | null;
  /** Absent : rien a effacer. */
  onReset?: () => void;
  /** Present juste apres un "Reset". */
  onUndo?: () => void;
}) {
  // `0` = skin de base du champion.
  const splashUrl = championArtUrl("splash", champion.alias, 0);

  return (
    <GlassCard className="relative overflow-hidden p-0">
      <div className="absolute inset-0">
        <img
          src={splashUrl}
          alt=""
          aria-hidden
          className="h-full w-full object-cover object-top opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/60 to-bg/0" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/30 to-transparent" />
      </div>

      <div className="relative z-10 flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent-light">
            Library
          </span>
          <h2 className="m-0 text-2xl font-bold text-white sm:text-3xl">
            <GradientText>{champion.name}</GradientText>
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/60">
            <span className="inline-flex items-center gap-1.5">
              <Trophy className="h-3 w-3" aria-hidden />
              {formatMastery(champion.mastery)}
            </span>
            {eligible && (
              <>
                <span className="text-white/30">•</span>
                <span>{eligible}</span>
              </>
            )}
          </div>
        </div>

        {/* "Undo" ne prend pas la place de "Reset" : un double-clic annulerait. */}
        <div className="flex items-center gap-2">
          <span role="status" className="text-sm text-white">
            {onUndo && "Choices reset"}
          </span>
          {onUndo && (
            <Button autoFocus variant="secondary" size="sm" onClick={onUndo}>
              Undo
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={onReset}
            disabled={!onReset}
            icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden />}
          >
            Reset
          </Button>
        </div>
      </div>
    </GlassCard>
  );
}

function SkinRow({
  skin,
  championAlias,
  offByDefault,
  inPool,
  isExcluded,
  onToggle,
  onSetMany,
}: {
  skin: OwnedSkin;
  championAlias: string;
  /** Le skin de base, que le reglage "Include default skin" ecarte. */
  offByDefault: boolean;
  /** Un tirage peut donner ce skin. */
  inPool: boolean;
  isExcluded: (id: number) => boolean;
  onToggle: (id: number) => void;
  onSetMany: (ids: number[], exclude: boolean) => void;
}) {
  const skinExcluded = isExcluded(skin.id);
  // Le tirage y revient quand il ne reste rien d'autre.
  const lastResort = inPool && (offByDefault || skinExcluded);
  const [chromasOpen, setChromasOpen] = useState(false);
  const reduced = useReducedMotion();

  // Real chroma colors, fetched lazily the first time the row is expanded so a
  // swatch can preview each variant (same source as the in-game ChromaBalls).
  const [chromaColors, setChromaColors] = useState<Record<number, string | null>>(
    {}
  );
  useEffect(() => {
    if (!chromasOpen || skin.chromas.length === 0) return;
    let cancelled = false;
    api
      .getSkinChromaColors(skin.championId, skin.id)
      .then((map) => {
        if (!cancelled) setChromaColors(map);
      })
      .catch(() => {
        if (!cancelled) setChromaColors({});
      });
    return () => {
      cancelled = true;
    };
  }, [chromasOpen, skin.championId, skin.id, skin.chromas.length]);

  const splashUrl = championArtUrl(
    "splash",
    championAlias,
    skinIndexOf(skin.championId, skin.id)
  );

  const includedChromas = skin.chromas.filter(
    (c) => !isExcluded(c.id)
  ).length;

  return (
    <div
      className={cn(
        "rounded-2xl border bg-white/[0.02] transition-all duration-200",
        inPool
          ? "border-white/[0.06] hover:border-white/15"
          : "border-white/[0.04]"
      )}
    >
      <div className="flex items-center gap-3 p-2.5 pr-3">
        <div className="relative h-14 w-[100px] shrink-0 overflow-hidden rounded-xl border border-white/[0.06]">
          <img
            src={splashUrl}
            alt=""
            aria-hidden
            loading="lazy"
            className={cn(
              "h-full w-full object-cover transition-opacity duration-300",
              !inPool && "opacity-40 grayscale"
            )}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span
            className={cn(
              "truncate text-sm font-semibold",
              inPool ? "text-white" : "text-white/70"
            )}
          >
            {skin.name}
          </span>
          {lastResort ? (
            <span className="text-xs text-white/70">
              Nothing else to roll, so you&apos;ll get this one.
            </span>
          ) : offByDefault ? (
            <Link
              to="/settings"
              className="self-start py-1 text-xs text-accent-light underline underline-offset-2 hover:text-white"
            >
              Change in Settings
            </Link>
          ) : skinExcluded ? (
            <span className="text-xs text-white/70">
              {skin.chromas.length ? "Excluded, with its chromas" : "Excluded"}
            </span>
          ) : skin.chromas.length > 0 ? (
            <button
              type="button"
              aria-expanded={chromasOpen}
              onClick={() => setChromasOpen((o) => !o)}
              className="mt-0.5 inline-flex items-center gap-1 self-start text-[11px] font-medium text-white/55 transition-colors hover:text-white/80"
            >
              {chromasOpen ? (
                <ChevronUp className="h-3 w-3" aria-hidden />
              ) : (
                <ChevronDown className="h-3 w-3" aria-hidden />
              )}
              {includedChromas}/{skin.chromas.length} chroma
              {skin.chromas.length > 1 ? "s" : ""}
            </button>
          ) : (
            <span className="text-[11px] font-medium uppercase tracking-wider text-white/55">
              No chroma
            </span>
          )}
        </div>
        {!offByDefault ? (
          <Toggle
            checked={!skinExcluded}
            onChange={() => onToggle(skin.id)}
            aria-label={`Toggle ${skin.name}`}
          />
        ) : (
          !lastResort && (
            <span className="shrink-0 text-xs font-medium text-white/70">
              Off by default
            </span>
          )
        )}
      </div>

      <AnimatePresence initial={false}>
        {chromasOpen && inPool && skin.chromas.length > 0 && (
          <motion.div
            key="chromas"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={
              reduced
                ? { duration: 0 }
                : { type: "spring", stiffness: 380, damping: 32 }
            }
            className="overflow-hidden"
          >
            <div className="flex flex-wrap gap-1.5 border-t border-white/[0.04] p-2.5 pt-3">
              {skin.chromas.map((chroma) => {
                const excluded = isExcluded(chroma.id);
                return (
                  <ChromaChip
                    key={chroma.id}
                    label={extractChromaColor(chroma.name)}
                    color={chromaColors[chroma.id] ?? null}
                    excluded={excluded}
                    onClick={() => onToggle(chroma.id)}
                  />
                );
              })}
              <ChromaBulkButton
                onClick={() =>
                  onSetMany(
                    skin.chromas.map((c) => c.id),
                    includedChromas > 0 // if any are included → exclude all
                  )
                }
                label={includedChromas > 0 ? "Exclude all" : "Include all"}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ChromaChip({
  label,
  color,
  excluded,
  onClick,
}: {
  label: string;
  color: string | null;
  excluded: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150",
        excluded
          ? "border-white/[0.06] bg-white/[0.01] text-white/55 line-through hover:border-white/15 hover:text-white/70"
          : "border-accent/30 bg-accent/10 text-white hover:border-accent/50"
      )}
      aria-pressed={!excluded}
      title={excluded ? `${label} (excluded)` : label}
    >
      <span
        aria-hidden
        className={cn(
          "h-2.5 w-2.5 shrink-0 rounded-full border border-white/30",
          excluded && "opacity-50"
        )}
        style={{ backgroundColor: color ?? "rgba(255,255,255,0.18)" }}
      />
      {label}
    </button>
  );
}

function ChromaBulkButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-white/[0.08] bg-transparent px-2.5 py-1 text-xs font-medium text-white/55 transition-colors duration-150 hover:border-white/20 hover:text-white"
    >
      {label}
    </button>
  );
}

function SkinSkeleton() {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {Array.from({ length: 4 }).map((_, i) => (
        <li
          key={i}
          className="flex items-center gap-3 rounded-2xl border border-white/[0.04] bg-white/[0.01] p-2.5 pr-3"
        >
          <div className="h-14 w-[100px] shrink-0 animate-pulse rounded-xl bg-white/5" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-3 w-32 animate-pulse rounded-full bg-white/5" />
            <div className="h-2 w-20 animate-pulse rounded-full bg-white/5" />
          </div>
          <div className="h-[26px] w-12 animate-pulse rounded-full bg-white/5" />
        </li>
      ))}
    </ul>
  );
}

function formatMastery(points: number): string {
  if (points <= 0) return "0 pts";
  if (points >= 1_000_000) return `${(points / 1_000_000).toFixed(1)}M pts`;
  if (points >= 1_000) return `${Math.round(points / 1_000)}k pts`;
  return `${points} pts`;
}

