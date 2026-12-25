import type { OwnedSkin, Selection, LcuFriend } from "./types";

type Unsub = () => void;
const lcu = window.lcu;

const asUnsub = (ret: unknown): Unsub =>
  typeof ret === "function" ? (ret as () => void) : () => { };

export const api = {
  // connection
  getStatus: () => lcu.getStatus(),
  onStatus: (cb: (s: string) => void): Unsub => asUnsub(lcu.onStatus(cb)),

  // identity & friends
  getIdentity: () => lcu.getIdentity(),
  getFriends: () => lcu.getFriends() as Promise<LcuFriend[] | null>,
  getLobbyMembers: () => lcu.getLobbyMembers(),

  // invitations
  takeJoinCode: () => lcu.takeJoinCode(),
  notifyInvite: (fromName: string) => lcu.notifyInvite(fromName),
  onOpenPremade: (cb: () => void): Unsub => asUnsub(lcu.onOpenPremade(cb)),

  getChampionName: (championId: number) => lcu.getChampionName(championId),

  // summoner name
  getSummonerName: () => lcu.getSummonerName(),
  onSummonerName: (cb: (name: string) => void): Unsub =>
    asUnsub(lcu.onSummonerName(cb)),

  // gameflow
  getPhase: () => lcu.getPhase(),
  onPhase: (cb: (p: string) => void): Unsub => asUnsub(lcu.onPhase(cb)),

  // skins
  getSkins: () => lcu.getSkins() as Promise<OwnedSkin[]>,
  onSkins: (cb: (s: OwnedSkin[]) => void): Unsub => asUnsub(lcu.onSkins(cb)),

  applySkinId(skinId: number) {
    return window.lcu.applySkinId(skinId);
  },

  // options
  getIncludeDefault: () => lcu.getIncludeDefault(),
  toggleIncludeDefault: () => lcu.toggleIncludeDefault(),
  setIncludeDefault: (v: boolean) => lcu.setIncludeDefault(v),
  getAutoRoll: () => lcu.getAutoRoll(),
  toggleAutoRoll: () => lcu.toggleAutoRoll(),
  setAutoRoll: (v: boolean) => lcu.setAutoRoll(v),
  getPerformanceMode: () => lcu.getPerformanceMode(),
  togglePerformanceMode: () => lcu.togglePerformanceMode(),
  setPerformanceMode: (v: boolean) => lcu.setPerformanceMode(v),
  getOpenAtLogin: () => lcu.getOpenAtLogin(),
  setOpenAtLogin: (v: boolean) => lcu.setOpenAtLogin(v),
  getAutoAcceptMatch: () => lcu.getAutoAcceptMatch(),
  setAutoAcceptMatch: (v: boolean) => lcu.setAutoAcceptMatch(v),
  getWardAutoRoll: () => lcu.getWardAutoRoll(),
  setWardAutoRoll: (v: boolean) => lcu.setWardAutoRoll(v),

  // actions
  rerollSkin: () => lcu.rerollSkin(),
  rerollSkinOnly: () => lcu.rerollSkinOnly(),
  rerollChroma: () => lcu.rerollChroma(),

  // match lock
  getMatchLock: () => lcu.getMatchLock(),
  setMatchLock: (locked: boolean) => lcu.setMatchLock(locked),
  onMatchLock: (cb: (locked: boolean) => void): Unsub =>
    asUnsub(lcu.onMatchLock(cb)),
  getSkinChromaColors: (championId: number, skinId: number) =>
    lcu.getSkinChromaColors({ championId, skinId }),

  // selection
  getSelection: () => lcu.getSelection() as Promise<Selection>,
  onSelection: (cb: (s: Selection) => void): Unsub =>
    asUnsub(lcu.onSelection(cb)),

  // summoner
  getSummonerIcon: () => lcu.getSummonerIcon(),
  onSummonerIcon: (cb: (id: number) => void): Unsub =>
    asUnsub(lcu.onSummonerIcon(cb)),

  // misc
  openExternal: (url: string) => lcu.openExternal(url),

  openLogsFolder: () => lcu.openLogsFolder(),

  // aliases for specific targeting
  setSkin: (id: number) => lcu.applySkinId(id),
  setChroma: (id: number) => lcu.applySkinId(id),

  // history
  getHistorySettings: () => lcu.getHistorySettings(),
  setHistorySettings: (settings: { historySize?: number; historyEnabled?: boolean }) =>
    lcu.setHistorySettings(settings),
  getRecentHistory: (championId: number) => lcu.getRecentHistory(championId),
  getGlobalRecentHistory: (limit: number) => lcu.getGlobalRecentHistory(limit),
  addToHistory: (championId: number, skinId: number, chromaId: number) =>
    lcu.addToHistory(championId, skinId, chromaId),
  clearHistory: (championId?: number) => lcu.clearHistory(championId),

  // exclusions (skin/chroma random pool)
  getAllExclusions: () => lcu.getAllExclusions(),
  onExclusions: (cb: (all: Record<number, number[]>) => void): Unsub =>
    asUnsub(lcu.onExclusions(cb)),
  setExcluded: (championId: number, id: number, excluded: boolean) =>
    lcu.setExcluded(championId, id, excluded),
  bulkSetExcluded: (championId: number, ids: number[], excluded: boolean) =>
    lcu.bulkSetExcluded(championId, ids, excluded),
  clearExclusions: (championId?: number) => lcu.clearExclusions(championId),
};

// Telemetry exports
export const getTelemetryConsent = () => window.lcu.getTelemetryConsent();
export const setTelemetryConsent = (enabled: boolean) =>
  window.lcu.setTelemetryConsent(enabled);
export const isFirstLaunch = () => window.lcu.isFirstLaunch();

// Onboarding exports — wraps the IPC bridge so the renderer never reaches
// into `window.lcu` directly. Mirrors the pattern used by `updatesApi`.
export const onboardingApi = {
  getState: () => window.lcu.onboardingGetState(),
  markCompleted: (key: OnboardingKey) =>
    window.lcu.onboardingMarkCompleted(key),
  reset: () => window.lcu.onboardingReset(),
};

// Draft Companion — preference du sidecar. La fenetre est pilotee par le main
// process (machine a etats de presentation) ; le renderer ne fait que lire et
// ecrire l'option.
export const companionApi = {
  getEnabled: () => window.companion.getEnabled(),
  setEnabled: (v: boolean) => window.companion.setEnabled(v),
  hide: () => window.companion.hide(),

  getHotkeysEnabled: () => window.companion.getHotkeysEnabled(),
  setHotkeysEnabled: (v: boolean) => window.companion.setHotkeysEnabled(v),
  getHotkeys: () => window.companion.getHotkeys(),
  onHotkeys: (cb: (map: CompanionHotkeyMap) => void): Unsub =>
    asUnsub(window.companion.onHotkeys(cb)),
  shouldSuggest: () => window.companion.shouldSuggest(),

  // Relais premade : la fenetre principale publie, le sidecar consomme.
  publishRoom: (state: CompanionRoomState | null) =>
    window.companion.publishRoom(state),
  getRoom: () => window.companion.getRoom(),
  onRoom: (cb: (state: CompanionRoomState | null) => void): Unsub =>
    asUnsub(window.companion.onRoom(cb)),
  sendAction: (action: CompanionAction) => window.companion.sendAction(action),
  onAction: (cb: (action: CompanionAction) => void): Unsub =>
    asUnsub(window.companion.onAction(cb)),
};

// Updates exports — pilote la pastille in-app dans la title bar
export const updatesApi = {
  getState: () => window.updates.getState(),
  check: () => window.updates.check(),
  download: () => window.updates.download(),
  install: () => window.updates.install(),
  onStatus: (cb: (state: UpdateState) => void): Unsub =>
    asUnsub(window.updates.onStatus(cb)),
};
