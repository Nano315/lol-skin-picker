import { cn } from "@/lib/utils";
import type { OwnedSkin, Selection, ConnectionStatus } from "@/features/types";
import {
  roomsClient,
  type RoomState,
  type GroupSkinOption,
} from "@/features/roomsClient";
import { teamActionLabel } from "@/features/premade/teamAction";
import RollStatus from "@/components/skin/RollStatus";
import { ColorSuggestionButton } from "./ColorSuggestionButton";
import RerollActions from "./RerollActions";

type ControlBarProps = {
  phase: string;
  status?: ConnectionStatus;
  selection: Selection;
  skins: OwnedSkin[];
  onChanged: () => void;
  room?: RoomState;
  isOwner?: boolean;
  skinOptions?: GroupSkinOption[];
  isSyncing?: boolean;
  syncProgress?: number;
  suggestColor?: (skinId: number, chromaId: number) => Promise<{ success: boolean; error?: string }>;
};

/**
 * Multi-aware wrapper used in Rooms.
 *
 * Composé de 3 strates : strip de suggestions (membres uniquement), l'état du
 * skin, puis la rangée d'actions, avec le bouton d'équipe côté owner (cf.
 * RerollActions).
 *
 * En solo (Home) on n'utilise pas ControlBar — RollStatus et RerollActions
 * sont appelés directement, sans bouton d'équipe.
 */
export default function ControlBar({
  phase,
  status = "disconnected",
  selection,
  skins,
  onChanged,
  room,
  isOwner = false,
  skinOptions,
  isSyncing = false,
  suggestColor,
}: ControlBarProps) {
  const notInChampSelect = phase !== "ChampSelect";

  // ---------- Member-side : color suggestions strip ----------
  const synergyColors = (room?.synergy?.colors ?? []).filter(
    (c) => c.combinationCount > 0
  );
  // Denominator for synergy badges = members who actually submitted
  // owned-options (not just everyone in the room). Updates automatically on
  // every room-state push since `member.isReady` flips with `owned-options`.
  const readyMembersCount = (room?.members ?? []).filter((m) => m.isReady).length;

  const showSuggestionStrip =
    !isOwner &&
    !!room &&
    synergyColors.length > 0 &&
    !notInChampSelect &&
    selection.locked === true &&
    !!suggestColor;

  // ---------- Owner-side : bouton d'équipe ----------
  const teamAction =
    isOwner && room
      ? {
          label: teamActionLabel(
            room,
            roomsClient.getMemberId(),
            !notInChampSelect
          ),
          onClick: () => roomsClient.requestGroupReroll(),
        }
      : undefined;

  return (
    <div className="flex w-full flex-col gap-4">
      {/* ---------- Color Suggestions (members only) ---------- */}
      {showSuggestionStrip && (
        <div
          className={cn(
            "flex flex-col gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 transition-opacity",
            isSyncing && "pointer-events-none opacity-60"
          )}
        >
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Suggest a color to the room owner
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {synergyColors.map((synergy) => (
              <ColorSuggestionButton
                key={synergy.color}
                synergy={synergy}
                skinOptions={skinOptions || []}
                totalMembers={readyMembersCount}
                suggestColor={suggestColor!}
                disabled={isSyncing}
              />
            ))}
          </div>
        </div>
      )}

      {!notInChampSelect && status === "connected" && (
        <RollStatus selection={selection} skins={skins} />
      )}

      {/* ---------- Actions (+ bouton d'équipe en owner) ---------- */}
      <RerollActions
        phase={phase}
        status={status}
        selection={selection}
        skins={skins}
        onChanged={onChanged}
        disabled={isSyncing}
        teamAction={teamAction}
      />
    </div>
  );
}
