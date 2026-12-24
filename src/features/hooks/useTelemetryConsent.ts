import { useState, useEffect, useCallback } from "react";

export function useTelemetryConsent() {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    window.lcu.getTelemetryConsent().then((value) => {
      setEnabled(value);
      setLoading(false);
    });
  }, []);

  // L'accueil et Settings montrent le meme choix, parfois en meme temps.
  useEffect(() => {
    const onChange = (e: Event) =>
      setEnabled((e as CustomEvent<{ enabled: boolean }>).detail.enabled);
    window.addEventListener("telemetry-consent-changed", onChange);
    return () =>
      window.removeEventListener("telemetry-consent-changed", onChange);
  }, []);

  const setConsent = useCallback(async (value: boolean) => {
    await window.lcu.setTelemetryConsent(value);
    window.dispatchEvent(
      new CustomEvent("telemetry-consent-changed", { detail: { enabled: value } })
    );
  }, []);

  return { enabled, setConsent, loading };
}
