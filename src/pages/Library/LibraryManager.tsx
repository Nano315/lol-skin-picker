import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Header from "@/components/layout/Header";
import { useConnection } from "@/features/hooks/useConnection";
import { useOwnedChampions } from "@/features/championLibrary/useChampionLibrary";
import { useExclusions } from "@/features/exclusions/useExclusions";
import { Button, GradientText } from "@/components/ui";
import { EmptyState } from "@/components/empty/EmptyState";
import { LeagueClosed } from "@/components/empty/LeagueClosed";
import { cn } from "@/lib/utils";
import { ArrowLeft, TriangleAlert } from "lucide-react";
import { ChampionList } from "./ChampionList";
import { ChampionDetail } from "./ChampionDetail";

// Module-level memo so leaving and re-entering the Library page keeps the
// previously-selected champion. Survives navigation, resets on app restart.
let lastSelectedChampionId: number | null = null;

export default function LibraryManager() {
  const { status, iconId } = useConnection();
  const { champions, loading, failed, refresh } = useOwnedChampions();
  const exclusions = useExclusions();

  /** Sous 1 024 px, la liste et le detail se remplacent. */
  const [detailOpen, setDetailOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const backToList = () => {
    flushSync(() => setDetailOpen(false));
    listRef.current?.querySelector<HTMLElement>("[aria-current]")?.focus();
  };

  const [selectedId, setSelectedId] = useState<number | null>(
    lastSelectedChampionId
  );

  useEffect(() => {
    lastSelectedChampionId = selectedId;
  }, [selectedId]);

  // If the persisted selection no longer matches an owned champion (skins
  // re-fetched, champ no longer owned, etc.), drop it so ChampionList's
  // auto-select kicks back in.
  useEffect(() => {
    if (
      selectedId !== null &&
      champions.length > 0 &&
      !champions.some((c) => c.id === selectedId)
    ) {
      setSelectedId(null);
    }
  }, [selectedId, champions]);

  const selectedChampion =
    selectedId !== null ? champions.find((c) => c.id === selectedId) ?? null : null;

  return (
    <div className="app">
      <Header status={status} iconId={iconId} />
      <main className="mx-auto w-full max-w-[1200px] pb-3 pt-4">
        {status !== "connected" ? (
          <LeagueClosed next="Then choose which skins can come up." />
        ) : failed && champions.length === 0 ? (
          <EmptyState
            icon={<TriangleAlert className="h-6 w-6" aria-hidden />}
            title={
              <>
                Couldn&apos;t load your <GradientText>champions</GradientText>
              </>
            }
            description="League may still be starting. We try again every few seconds."
            action={
              <Button
                variant="secondary"
                onClick={() => void refresh()}
                loading={loading}
              >
                Try again
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
            <div ref={listRef} className={cn(detailOpen && "max-lg:hidden")}>
              <ChampionList
                champions={champions}
                exclusionsByChampion={exclusions ?? {}}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onOpen={() => setDetailOpen(true)}
                loading={loading}
                failed={failed}
                onRefresh={refresh}
              />
            </div>
            <div className={cn(!detailOpen && "max-lg:hidden")}>
              {detailOpen && (
                <Button
                  autoFocus
                  variant="secondary"
                  size="sm"
                  className="mb-3 lg:hidden"
                  icon={<ArrowLeft className="h-4 w-4" aria-hidden />}
                  onClick={backToList}
                >
                  Back to champions
                </Button>
              )}
              {selectedChampion && exclusions && (
                <ChampionDetail
                  key={selectedChampion.id}
                  champion={selectedChampion}
                  excluded={exclusions[selectedChampion.id] ?? []}
                />
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
