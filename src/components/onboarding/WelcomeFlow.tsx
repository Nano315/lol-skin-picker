import { useEffect, useState } from "react";
import { Dices, SlidersHorizontal } from "lucide-react";
import SafetyNote from "@/components/SafetyNote";
import { ToggleRow } from "@/components/controls/SettingRow";
import { Button, Modal } from "@/components/ui";
import { api } from "@/features/api";
import { useTelemetryConsent } from "@/features/hooks/useTelemetryConsent";

/**
 * Accueil du premier lancement, rejouable depuis Settings : la promesse et la
 * reponse a "est-ce risque ?", puis les deux seuls choix a faire.
 *
 * Fermer sans "Start" ne change aucun reglage : la telemetrie reste coupee tant
 * qu'on ne l'a pas cochee ET validee.
 */
export function WelcomeFlow({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const { enabled: telemetryNow, setConsent } = useTelemetryConsent();
  const [startsNow, setStartsNow] = useState(true);
  // `null` : pas touche, on montre le reglage en place.
  const [telemetry, setTelemetry] = useState<boolean | null>(null);
  const [starts, setStarts] = useState<boolean | null>(null);

  useEffect(() => {
    api.getOpenAtLogin().then(setStartsNow, () => {});
  }, []);

  const start = async () => {
    try {
      if (starts !== null && starts !== startsNow)
        await api.setOpenAtLogin(starts);
      await setConsent(telemetry ?? telemetryNow);
    } catch (err) {
      // Le reglage garde sa valeur d'avant, visible dans Settings.
      console.warn("[onboarding] choices not saved", err);
    }
    onDone();
  };

  if (step === 1) {
    return (
      <Modal
        intro
        title="You lock in. Skin Picker rolls."
        icon={<Dices className="h-5 w-5" aria-hidden />}
        onClose={onDone}
        footer={
          <Button className="ml-auto" onClick={() => setStep(2)}>
            Continue
          </Button>
        }
      >
        <p className="m-0 text-base leading-relaxed text-white/85">
          Lock in a champion in League. Skin Picker puts a random skin you own on
          it, chroma included. Nothing else to do.
        </p>
        <SafetyNote className="mt-5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4" />
      </Modal>
    );
  }

  return (
    <Modal
      intro
      title="Before you start"
      icon={<SlidersHorizontal className="h-5 w-5" aria-hidden />}
      onClose={onDone}
      footer={
        <>
          <Button variant="ghost" onClick={() => setStep(1)}>
            Back
          </Button>
          <Button className="ml-auto" onClick={() => void start()}>
            Start
          </Button>
        </>
      }
    >
      <ToggleRow
        label="Start with Windows"
        description="So you never miss a roll."
        checked={starts ?? startsNow}
        onChange={setStarts}
      />
      <ToggleRow
        label="Share anonymous usage data"
        description="Which features you use. Nothing about your account or your games."
        checked={telemetry ?? telemetryNow}
        onChange={setTelemetry}
      />
      <p className="m-0 mt-3 text-xs leading-relaxed text-white/65">
        You can change both later in Settings.
      </p>
    </Modal>
  );
}
