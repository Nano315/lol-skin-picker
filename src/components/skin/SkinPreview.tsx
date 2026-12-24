import type { CSSProperties, ReactNode } from "react";
import fallbackSkin from "/fallback-skin.png?url";
import { championArtUrl, skinIndexOf } from "@/features/utils/championArt";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

type SkinPreviewProps = {
  selection: { championId: number; championAlias: string; skinId: number };
  style?: CSSProperties;
  /** Pose sur le visuel. */
  children?: ReactNode;
};

/** Le skin en grand. Prend la hauteur que le reste de la page lui laisse. */
export default function SkinPreview({
  selection,
  style,
  children,
}: SkinPreviewProps) {
  const reduced = useReducedMotion();
  const splashUrl =
    selection.skinId && selection.championAlias
      ? championArtUrl(
          "splash",
          selection.championAlias,
          skinIndexOf(selection.championId, selection.skinId)
        )
      : "";
  const displayedSkin = splashUrl || fallbackSkin;

  // Key combines champion+skin so both changes trigger the crossfade.
  const animKey = `${selection.championId}-${selection.skinId}`;

  return (
    <div
      className="relative min-h-[180px] flex-1 overflow-hidden rounded-2xl border border-white/10 shadow-glass transition-[border-color,box-shadow] duration-300"
      style={style}
    >
      <AnimatePresence initial={false}>
        <motion.img
          key={animKey}
          src={displayedSkin}
          alt="current skin"
          className={cn(
            "absolute inset-0 h-full w-full object-cover",
            // Dans une fenetre basse, on coupe les pieds plutot que le visage.
            splashUrl && "object-[50%_20%]"
          )}
          initial={reduced ? false : { opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.01 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        />
      </AnimatePresence>
      {children}
    </div>
  );
}
