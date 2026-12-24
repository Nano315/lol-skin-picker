import type { CSSProperties, ReactNode } from "react";
import fallbackSkin from "/fallback-skin.png?url";
import { championArtUrl, skinIndexOf } from "@/features/utils/championArt";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

type SkinPreviewProps = {
  selection: { championId: number; championAlias: string; skinId: number };
  /** Prend la hauteur donnee par le parent au lieu d'un format 16:9. */
  fill?: boolean;
  style?: CSSProperties;
  /** Pose sur le visuel. */
  children?: ReactNode;
};

export default function SkinPreview({
  selection,
  fill = false,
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
    <div className={cn("skin-wrapper", fill && "is-fill")} style={style}>
      <AnimatePresence initial={false}>
        <motion.img
          key={animKey}
          src={displayedSkin}
          alt="current skin"
          className={cn("skin-img", splashUrl && "is-splash")}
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
