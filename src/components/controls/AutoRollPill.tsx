import { useEffect, useState } from "react";
import { Chip } from "@/components/ui";
import { api } from "@/features/api";
import { usePrefs } from "@/features/hooks/usePrefs";
import { cn } from "@/lib/utils";

/**
 * Pill toggle "Auto-roll on/off". Source de vérité = backend, mais on lit le pref
 * local d'abord pour éviter un flash. Largeur fixe pour qu'on/off
 * n'induisent pas de shift de layout.
 */
export default function AutoRollPill() {
  const { save: savePref, read: readPref } = usePrefs();
  const [active, setActive] = useState<boolean>(() => readPref("autoRoll") ?? true);

  useEffect(() => {
    let cancelled = false;
    api
      .getAutoRoll()
      .then((v) => {
        if (!cancelled) setActive(!!v);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = () => {
    const next = !active;
    setActive(next);
    savePref("autoRoll", next);
    void api.setAutoRoll(next).catch(() => {});
  };

  return (
    <Chip
      tone={active ? "active" : "neutral"}
      role="switch"
      aria-checked={active}
      onClick={toggle}
      title={
        active
          ? "Disable auto-roll on champion lock"
          : "Enable auto-roll on champion lock"
      }
      className="min-w-32"
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          active ? "bg-accent-light" : "bg-white/35"
        )}
      />
      Auto-roll {active ? "on" : "off"}
    </Chip>
  );
}
