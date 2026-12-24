import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Header from "@/components/layout/Header";
import { useConnection } from "@/features/hooks/useConnection";
import { useGameflow } from "@/features/hooks/useGameflow";
import { useOwnedChampions } from "@/features/championLibrary/useChampionLibrary";
import { useExclusions } from "@/features/exclusions/useExclusions";
import { Button, GradientText } from "@/components/ui";
import { EmptyState } from "@/components/empty/EmptyState";
import { cn } from "@/lib/utils";
import { ArrowLeft, BookOpen, TriangleAlert } from "lucide-react";
import { ChampionList } from "./ChampionList";
import { ChampionDetail } from "./ChampionDetail";

// Module-level memo so leaving and re-entering the Library page keeps the
// previously-selected champion. Survives navigation, resets on app restart.
let lastSelectedChampionId: number | null = null;

export default function LibraryManager() {
  const { status, iconId } = useConnection();
  const phase = useGameflow();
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

  const isReady = status === "connected";

  return (
    <div className="app">
      <Header status={status} phase={phase} iconId={iconId} />
      <main className="relative flex flex-col items-center px-4 pb-12 pt-7">
        <div className="mx-auto w-full max-w-[1120px] px-2 sm:px-4">
          {!isReady ? (
            <div className="mx-auto max-w-[720px]">
              <EmptyState
                icon={<BookOpen className="h-6 w-6" aria-hidden />}
                eyebrow="Library"
                title={
                  <>
                    Connect your <GradientText>Client</GradientText>
                  </>
                }
                description="Your owned champions and skins load in as soon as the League client is detected — then you can curate which skins the random pool can pick from."
                status={{
                  // Same as Solo — `"unknown"` means we haven't resolved
                  // the LCU IPC yet, which is the only "still looking"
                  // state in the union (no "checking" literal exists).
                  label:
                    status === "unknown"
                      ? "Looking for the client…"
                      : "Client not detected",
                  tone: "warning",
                }}
              />
            </div>
          ) : failed && champions.length === 0 ? (
            <div className="mx-auto max-w-[720px]">
              <EmptyState
                icon={<TriangleAlert className="h-6 w-6" aria-hidden />}
                eyebrow="Library"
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
            </div>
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
        </div>
      </main>
    </div>
  );
}
