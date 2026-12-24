import { useSyncExternalStore } from "react";
import { api } from "../api";

/** Derniere phase connue : une page ouverte en pleine partie doit la savoir des son premier rendu. */
let lastPhase = "Unknown";
const listeners = new Set<() => void>();
let off: (() => void) | undefined;

const update = (next: string) => {
  lastPhase = next;
  for (const listener of listeners) listener();
};

/** Un seul abonnement au main process, partage par tous les composants. */
function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    api.getPhase().then(update);
    off = api.onPhase(update);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) off?.();
  };
}

export function useGameflow() {
  return useSyncExternalStore(subscribe, () => lastPhase);
}
