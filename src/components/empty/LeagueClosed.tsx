import { PlugZap } from "lucide-react";
import { GradientText } from "@/components/ui";
import { EmptyState } from "./EmptyState";

/** LoL est ferme : le meme ecran dans chaque onglet qui a besoin de lui. */
export function LeagueClosed({ next }: { next?: string }) {
  return (
    <EmptyState
      icon={<PlugZap className="h-6 w-6" aria-hidden />}
      title={
        <>
          Open <GradientText>League of Legends</GradientText>
        </>
      }
      description={`Skin Picker connects by itself.${next ? ` ${next}` : ""}`}
    />
  );
}
