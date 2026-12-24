import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ChevronDown, ChevronUp, RotateCcw, Trophy } from "lucide-react";
import {
  GlassCard,
  Reveal,
  GradientText,
  Button,
  Chip,
  ColorDot,
  Toggle,
} from "@/components/ui";
import {
  useChampionSkins,
  type OwnedChampion,
  type OwnedSkin,
} from "@/features/championLibrary/useChampionLibrary";
import { api } from "@/features/api";
import { extractChromaColor, formatMastery } from "@/features/utils/displayText";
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
              <p className="m-0 text-sm text-muted">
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
    <GlassCard className="p-0">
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
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-3xl font-bold text-white">
            <GradientText>{champion.name}</GradientText>
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-sm text-white/80">
            <span className="inline-flex items-center gap-1.5">
              <Trophy className="h-4 w-4" aria-hidden />
              {formatMastery(champion.mastery)}
            </span>
            {eligible && (
              <>
                <span aria-hidden>•</span>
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
            icon={<RotateCcw className="h-4 w-4" aria-hidden />}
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
    <div className="rounded-2xl border border-white/10 bg-white/5">
      <div className="flex items-center gap-3 p-2.5 pr-3">
        <div className="relative h-14 w-[100px] shrink-0 overflow-hidden rounded-lg border border-white/10">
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
              inPool ? "text-white" : "text-muted"
            )}
          >
            {skin.name}
          </span>
          {lastResort ? (
            <span className="text-xs text-muted">
              Nothing else to roll, so you&apos;ll get this one.
            </span>
          ) : offByDefault ? (
            <Link
              to="/settings"
              className="relative self-start text-xs text-accent-light underline underline-offset-2 after:absolute after:-inset-2 hover:text-white"
            >
              Change in Settings
            </Link>
          ) : skinExcluded ? (
            <span className="text-xs text-muted">
              {skin.chromas.length ? "Excluded, with its chromas" : "Excluded"}
            </span>
          ) : skin.chromas.length > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              aria-expanded={chromasOpen}
              onClick={() => setChromasOpen((o) => !o)}
              // Le texte reste aligne sous le nom du skin.
              className="-ml-3 self-start text-xs font-medium"
              icon={
                chromasOpen ? (
                  <ChevronUp className="h-4 w-4" aria-hidden />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden />
                )
              }
            >
              {includedChromas}/{skin.chromas.length} chroma
              {skin.chromas.length > 1 ? "s" : ""}
            </Button>
          ) : (
            <span className="text-xs text-muted">No chroma</span>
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
            <span className="shrink-0 text-xs font-medium text-muted">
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
            <div className="flex flex-wrap gap-2 border-t border-white/10 p-3">
              {skin.chromas.map((chroma) => {
                const excluded = isExcluded(chroma.id);
                return (
                  <ChromaChip
                    key={chroma.id}
                    label={extractChromaColor(chroma.name)}
                    color={chromaColors[chroma.id]}
                    excluded={excluded}
                    onClick={() => onToggle(chroma.id)}
                  />
                );
              })}
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  onSetMany(
                    skin.chromas.map((c) => c.id),
                    includedChromas > 0 // if any are included → exclude all
                  )
                }
              >
                {includedChromas > 0 ? "Exclude all" : "Include all"}
              </Button>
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
  color?: string | null;
  excluded: boolean;
  onClick: () => void;
}) {
  return (
    <Chip
      tone={excluded ? "neutral" : "active"}
      onClick={onClick}
      className={cn(excluded && "text-muted line-through")}
      aria-pressed={!excluded}
      title={excluded ? `${label} (excluded)` : label}
    >
      <ColorDot color={color} />
      {label}
    </Chip>
  );
}

function SkinSkeleton() {
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {Array.from({ length: 4 }).map((_, i) => (
        <li
          key={i}
          className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5 pr-3"
        >
          <div className="h-14 w-[100px] shrink-0 animate-pulse rounded-lg bg-white/5" />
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

