import fallbackSkin from "/fallback-skin.png?url";
import { GlassCard } from "@/components/ui";
import type { RecentSkin } from "@/features/history/useGlobalRecentSkins";
import { championArtUrl, skinIndexOf } from "@/features/utils/championArt";
import { cn } from "@/lib/utils";

type LastPicksProps = {
  skins: RecentSkin[];
  /** Celui que la page montre en grand. */
  shown?: RecentSkin;
  onShow: (skin: RecentSkin) => void;
};

/** Les derniers skins joues : survoler ou choisir une vignette la montre en grand. */
export default function LastPicks({ skins, shown, onShow }: LastPicksProps) {
  return (
    <GlassCard hover={false} className="flex shrink-0 flex-col gap-3 px-5 py-4">
      <h2 className="m-0 text-base font-bold text-white">Last picks</h2>
      {skins.length === 0 ? (
        <p className="m-0 text-sm text-white/65">
          Your skins will show up here after your first game.
        </p>
      ) : (
        <ul className="m-0 flex list-none gap-2.5 overflow-x-auto p-0 pb-1">
          {skins.map((skin, i) => {
            const active = skin === shown;
            const show = () => onShow(skin);
            return (
              <li key={i} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={active}
                  title={skin.championName}
                  onClick={show}
                  onMouseEnter={show}
                  onFocus={show}
                  className={cn(
                    "group relative block h-[104px] w-[90px] overflow-hidden rounded-2xl border bg-black/30 transition-colors duration-200",
                    active
                      ? "border-accent-light"
                      : "border-white/10 hover:border-white/30"
                  )}
                >
                  <img
                    src={championArtUrl(
                      "tiles",
                      skin.championAlias,
                      skinIndexOf(skin.championId, skin.skinId)
                    )}
                    alt=""
                    loading="lazy"
                    draggable={false}
                    className={cn(
                      "h-full w-full object-cover transition-opacity duration-300",
                      !active && "opacity-70 group-hover:opacity-100"
                    )}
                    onError={(e) => {
                      // Skin trop recent pour Data Dragon.
                      e.currentTarget.src = fallbackSkin;
                    }}
                  />
                  <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black via-black/75 to-transparent px-2 pb-1.5 pt-4 text-xs font-semibold text-white">
                    {skin.championName}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </GlassCard>
  );
}
