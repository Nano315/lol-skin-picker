import { useSyncExternalStore } from "react";
import { api } from "../api";

type Connection = {
  status: "unknown" | "connected" | "disconnected";
  iconId: number | null;
};

/** Dernier etat connu : changer d'onglet ne doit pas faire clignoter "League closed". */
let last: Connection = { status: "unknown", iconId: null };
const listeners = new Set<() => void>();
let off: (() => void) | undefined;

const update = (next: Partial<Connection>) => {
  last = { ...last, ...next };
  for (const listener of listeners) listener();
};
const setStatus = (status: string) =>
  update({ status: status === "connected" ? "connected" : "disconnected" });
const setIcon = (iconId: number | null) => {
  if (typeof iconId === "number") update({ iconId });
};

/** Un seul abonnement au main process, partage par tous les composants. */
function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    api.getStatus().then(setStatus, () => setStatus("disconnected"));
    api.getSummonerIcon().then(setIcon, () => {});
    const offStatus = api.onStatus(setStatus);
    const offIcon = api.onSummonerIcon(setIcon);
    off = () => {
      offStatus();
      offIcon();
    };
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) off?.();
  };
}

export function useConnection() {
  return useSyncExternalStore(subscribe, () => last);
}
