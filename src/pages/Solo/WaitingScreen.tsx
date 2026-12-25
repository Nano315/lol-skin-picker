import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dices, Users } from "lucide-react";
import SafetyNote from "@/components/SafetyNote";
import { EmptyState } from "@/components/empty/EmptyState";
import { LeagueClosed } from "@/components/empty/LeagueClosed";
import LastPicks from "@/components/skin/LastPicks";
import SkinPreview from "@/components/skin/SkinPreview";
import { Button, GlassCard, GradientText } from "@/components/ui";
import { useLobbyMates } from "@/features/hooks/useOnlineFriends";
import {
  useGlobalRecentSkins,
  type RecentSkin,
} from "@/features/history/useGlobalRecentSkins";

type WaitingScreenProps = {
  /** Le client LoL est ouvert. */
  connected: boolean;
  autoRoll: boolean;
};

/** Hors selection des champions : ce que l'app attend, et les derniers skins joues. */
export default function WaitingScreen({
  connected,
  autoRoll,
}: WaitingScreenProps) {
  const navigate = useNavigate();
  const { skins, firstUse } = useGlobalRecentSkins();
  const lobbyMates = useLobbyMates();
  const [picked, setPicked] = useState<RecentSkin | null>(null);
  const shown = picked ?? skins[0];

  const title = (
    <>
      Ready for your <GradientText>next game</GradientText>
    </>
  );
  const playWithFriends = (
    <Button
      onClick={() => navigate("/premade")}
      icon={<Users className="h-4 w-4" aria-hidden />}
    >
      {lobbyMates.length ? "Play with your lobby" : "Play with friends"}
    </Button>
  );

  let message =
    "Lock in a champion in League. Skin Picker puts a random skin you own on it. Nothing else to do.";
  if (!autoRoll)
    message =
      "Auto-roll is off. Lock in a champion in League, then hit Reroll here for a random skin.";
  else if (shown)
    message = `${shown === skins[0] ? "Last pick" : "Recent pick"}: ${shown.championName}`;

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-3 pb-3 pt-4">
      {!connected ? (
        <LeagueClosed />
      ) : shown ? (
        <SkinPreview selection={shown}>
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 bg-gradient-to-t from-black via-black/75 to-transparent px-6 pb-5 pt-16">
            <div className="min-w-0">
              <h2 className="m-0 text-3xl font-bold text-white">{title}</h2>
              <p className="m-0 mt-1 text-sm text-white/80">{message}</p>
            </div>
            {playWithFriends}
          </div>
        </SkinPreview>
      ) : (
        <EmptyState
          icon={<Dices className="h-6 w-6" aria-hidden />}
          title={title}
          description={message}
          action={playWithFriends}
        />
      )}

      {(firstUse || (connected && skins.length > 0)) && (
        <LastPicks skins={skins} shown={shown} onShow={setPicked} />
      )}
      {firstUse && (
        <GlassCard className="shrink-0 px-5 py-4">
          <SafetyNote />
        </GlassCard>
      )}
    </main>
  );
}
