import { useEffect, useState } from "react";
import { api } from "../api";

/** Derniere phase connue : une page ouverte en pleine partie doit la savoir des son premier rendu. */
let lastPhase = "Unknown";

export function useGameflow() {
  const [phase, setPhase] = useState(lastPhase);

  useEffect(() => {
    const update = (next: string) => {
      lastPhase = next;
      setPhase(next);
    };
    api.getPhase().then(update);
    const off = api.onPhase(update);
    return () => { if (typeof off === "function") off(); };
  }, []);

  return phase;
}
