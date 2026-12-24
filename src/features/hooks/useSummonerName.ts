import { useEffect, useState } from "react";
import { api } from "../api";

/** Dernier pseudo connu : revenir sur Premade ne doit pas repasser par "League is starting". */
let last = "";

/** Pseudo du joueur, vide tant que LoL ne l'a pas donne. */
export function useSummonerName(status: string) {
  const [name, setName] = useState(last);

  useEffect(() => {
    let cancelled = false;
    const update = (value?: string) => {
      if (cancelled) return;
      last = (value ?? "").trim();
      setName(last);
    };

    if (status !== "connected") {
      update();
      return;
    }
    api.getSummonerName().then(update, () => update());
    const off = api.onSummonerName(update);
    return () => {
      cancelled = true;
      off();
    };
  }, [status]);

  return name;
}
