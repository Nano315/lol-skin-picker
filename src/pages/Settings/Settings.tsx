import { useEffect, useState, type ReactNode } from "react";
import {
  AppWindow,
  ChevronDown,
  Compass,
  Dices,
  ExternalLink,
  FolderOpen,
  Swords,
  Users,
  type LucideIcon,
} from "lucide-react";
import Header from "@/components/layout/Header";
import SafetyNote from "@/components/SafetyNote";
import { SettingRow, ToggleRow } from "@/components/controls/SettingRow";
import { Button, GlassCard, Reveal } from "@/components/ui";
import { usePrefs, type PrefKey } from "@/features/hooks/usePrefs";
import { useTelemetryConsent } from "@/features/hooks/useTelemetryConsent";
import { useOnboarding } from "@/features/onboarding/useOnboarding";
import { useConnection } from "@/features/hooks/useConnection";
import { api, companionApi } from "@/features/api";
import { cn } from "@/lib/utils";

const REPO_URL = "https://github.com/Nano315/lol-skin-picker";

/** Montre le temps de lire les vrais reglages. */
const DEFAULTS = {
  companion: false,
  hotkeys: true,
  autoAccept: false,
  autoRoll: true,
  includeDefault: false,
  wards: false,
  avoidRecent: true,
  historySize: 5,
  sound: true,
  openAtLogin: true,
  lowSpec: false,
};
type Values = typeof DEFAULTS;

export default function Settings() {
  const { status, iconId } = useConnection();
  const { save, read } = usePrefs();
  const telemetry = useTelemetryConsent();
  const { state: onboarding, reset: resetOnboarding } = useOnboarding();
  const [values, setValues] = useState<Values>(DEFAULTS);

  // Relu aussi quand l'accueil se ferme : il change "Start with Windows".
  useEffect(() => {
    Promise.all([
      api.getIncludeDefault(),
      api.getAutoRoll(),
      api.getPerformanceMode(),
      api.getOpenAtLogin(),
      api.getHistorySettings(),
      api.getAutoAcceptMatch(),
      api.getWardAutoRoll(),
      companionApi.getEnabled(),
      companionApi.getHotkeysEnabled(),
    ]).then(
      ([
        incSrv,
        autoSrv,
        perfSrv,
        openAtLogin,
        history,
        autoAccept,
        wards,
        companion,
        hotkeys,
      ]) => {
        const incPref = read("includeDefault");
        const autoPref = read("autoRoll");
        const perfPref = read("performanceMode");

        setValues({
          companion,
          hotkeys,
          autoAccept,
          autoRoll: autoPref ?? autoSrv,
          includeDefault: incPref ?? incSrv,
          wards,
          avoidRecent: history.historyEnabled,
          historySize: history.historySize,
          sound: read("notificationSound") ?? true,
          openAtLogin,
          lowSpec: perfPref ?? perfSrv,
        });

        if (incPref !== null && incPref !== incSrv) {
          void api.setIncludeDefault(incPref).catch(() => {});
        }
        if (autoPref !== null && autoPref !== autoSrv) {
          void api.setAutoRoll(autoPref).catch(() => {});
        }
        if (perfPref !== null && perfPref !== perfSrv) {
          void api.setPerformanceMode(perfPref).catch(() => {});
        }
      }
    );
  }, [read, onboarding.welcomeCompleted]);

  /**
   * Montre le choix tout de suite, puis l'envoie au main process. Si l'ecriture
   * echoue, la vraie valeur revient au prochain passage sur la page.
   */
  function change<K extends keyof Values>(
    key: K,
    send?: (value: Values[K]) => Promise<unknown>,
    pref?: PrefKey
  ) {
    return (value: Values[K]) => {
      setValues((prev) => ({ ...prev, [key]: value }));
      if (pref) save(pref, value as boolean);
      void send?.(value).catch(() => {});
    };
  }

  return (
    <div className="app">
      <Header status={status} iconId={iconId} />
      <main className="mx-auto grid w-full max-w-[1200px] items-start gap-4 pb-6 pt-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Section title="In champion select" icon={Swords}>
            <ToggleRow
              label="Companion window"
              description="Swaps this window for a small one beside League during champion select. Made for a single screen."
              checked={values.companion}
              onChange={change("companion", companionApi.setEnabled)}
            />
            <ToggleRow
              label="Companion shortcuts"
              description="Alt+R, Alt+S and Alt+C reroll without leaving League. Only while the companion window is open."
              checked={values.hotkeys}
              onChange={change("hotkeys", companionApi.setHotkeysEnabled)}
              disabled={!values.companion}
            />
            <ToggleRow
              label="Auto-accept match"
              description="Accepts the ready check for you when a match is found."
              checked={values.autoAccept}
              onChange={change("autoAccept", api.setAutoAcceptMatch)}
            />
          </Section>

          <Section title="Rolls" icon={Dices}>
            <ToggleRow
              label="Auto-roll"
              description="Picks a random skin as soon as you lock in your champion."
              checked={values.autoRoll}
              onChange={change("autoRoll", api.setAutoRoll, "autoRoll")}
            />
            <ToggleRow
              label="Include the base skin"
              description="Rolls can also give you the champion's base skin."
              checked={values.includeDefault}
              onChange={change(
                "includeDefault",
                api.setIncludeDefault,
                "includeDefault"
              )}
            />
            <ToggleRow
              label="Auto-roll ward skin"
              description="Also changes your ward skin each time you lock in a champion."
              checked={values.wards}
              onChange={change("wards", api.setWardAutoRoll)}
            />
            <ToggleRow
              label="Avoid recent skins"
              description="Rolls skip the skins you just played."
              checked={values.avoidRecent}
              onChange={change("avoidRecent", (historyEnabled) =>
                api.setHistorySettings({ historyEnabled })
              )}
            />
            <SettingRow
              label="Recent skins to avoid"
              description="How many per champion."
            >
              <HistorySelect
                value={values.historySize}
                onChange={change("historySize", (historySize) =>
                  api.setHistorySettings({ historySize })
                )}
                disabled={!values.avoidRecent}
              />
            </SettingRow>
          </Section>
        </div>

        <div className="flex flex-col gap-4">
          <Section title="Rooms" icon={Users}>
            <ToggleRow
              label="Invitation sound"
              description="Plays a sound when a friend invites you to a room."
              checked={values.sound}
              onChange={change("sound", undefined, "notificationSound")}
            />
          </Section>

          <Section title="App" icon={AppWindow}>
            <ToggleRow
              label="Start with Windows"
              description="So you never miss a roll. It waits near the clock until League opens."
              checked={values.openAtLogin}
              onChange={change("openAtLogin", api.setOpenAtLogin)}
            />
            <ToggleRow
              label="Low spec mode"
              description="Turns off blurs and moving effects to spare older PCs."
              checked={values.lowSpec}
              onChange={change(
                "lowSpec",
                api.setPerformanceMode,
                "performanceMode"
              )}
            />
            <ToggleRow
              label="Share anonymous usage data"
              description="Which features you use. Nothing about your account or your games."
              checked={telemetry.enabled}
              onChange={(v) => void telemetry.setConsent(v)}
              disabled={telemetry.loading}
            />
            <TelemetryDetails />
            <SettingRow
              label="Welcome screens"
              description="Show the welcome screens again."
            >
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void resetOnboarding().catch(() => {})}
                icon={<Compass className="h-3.5 w-3.5" aria-hidden />}
              >
                Show
              </Button>
            </SettingRow>
            <SettingRow
              label="Debug logs"
              description="Open the logs folder to send files for bug reports."
            >
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void api.openLogsFolder()}
                icon={<FolderOpen className="h-3.5 w-3.5" aria-hidden />}
              >
                Open folder
              </Button>
            </SettingRow>
            <SettingRow
              label="Contact & feedback"
              description="Found a bug or have a suggestion? Tell us on GitHub."
            >
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void api.openExternal(`${REPO_URL}/issues`)}
                icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden />}
              >
                Open GitHub
              </Button>
            </SettingRow>
            <SettingRow
              label={`Skin Picker v${__APP_VERSION__}`}
              description="Free and open source, MIT license."
            >
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void api.openExternal(REPO_URL)}
                icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden />}
              >
                Source code
              </Button>
            </SettingRow>
            <SafetyNote className="mt-3" />
            {/* Disclaimer requis par les General Policies Riot (texte imposé, ne pas reformuler) */}
            <p className="m-0 mt-4 text-xs leading-relaxed text-muted">
              Skin Picker isn&apos;t endorsed by Riot Games and doesn&apos;t
              reflect the views or opinions of Riot Games or anyone officially
              involved in producing or managing Riot Games properties. Riot
              Games, and all associated properties are trademarks or registered
              trademarks of Riot Games, Inc.
            </p>
          </Section>
        </div>
      </main>
    </div>
  );
}

/* ---------- Local primitives (scoped to Settings) ---------- */

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Reveal>
      <GlassCard hover={false} className="px-6 pb-4 pt-5">
        <h2 className="m-0 mb-1 flex items-center gap-2.5 text-xl font-bold text-white">
          <Icon className="h-5 w-5 text-accent-light" aria-hidden />
          {title}
        </h2>
        {children}
      </GlassCard>
    </Reveal>
  );
}

function HistorySelect({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="relative inline-flex">
      <select
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        disabled={disabled}
        aria-label="Recent skins to avoid"
        className={cn(
          "appearance-none rounded-full border border-white/10 bg-white/[0.04] py-1.5 pl-4 pr-9 text-sm font-semibold text-white transition-colors duration-200",
          "hover:border-white/20 hover:bg-white/[0.06]",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
          "disabled:cursor-not-allowed disabled:opacity-40"
        )}
      >
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <option key={n} value={n} className="bg-bg text-white">
            {n}
          </option>
        ))}
      </select>
      <ChevronDown
        className={cn(
          "pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/60",
          disabled && "opacity-40"
        )}
        aria-hidden
      />
    </div>
  );
}

function TelemetryDetails() {
  return (
    <details className="group border-b border-white/[0.05] pb-3.5 text-sm">
      <summary
        className={cn(
          "flex min-h-8 cursor-pointer list-none items-center gap-1.5 text-white/70",
          "transition-colors duration-200 hover:text-white",
          "[&::-webkit-details-marker]:hidden"
        )}
      >
        <span className="font-medium">What data is collected?</span>
        <ChevronDown
          className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="mt-2 flex flex-col gap-3 text-xs leading-relaxed text-white/65">
        <div>
          <p className="m-0 mb-1 font-semibold text-white/80">Events we send</p>
          <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
            <li>
              Feature usage: rerolls, rooms (with the number of players),
              exclusions, team themes
            </li>
            <li>Settings you toggle (auto-roll, low spec mode, ward auto-roll…)</li>
            <li>App lifecycle: launch, screen views, updates applied</li>
            <li>League client connect / disconnect (no game data)</li>
          </ul>
        </div>
        <div>
          <p className="m-0 mb-1 font-semibold text-white/80">
            Auto-added by the analytics provider
          </p>
          <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
            <li>App version, OS, system language</li>
            <li>Country (derived from IP, then discarded)</li>
            <li>A random per-install identifier (no link to your Riot account)</li>
          </ul>
        </div>
        <p className="m-0 text-accent-light">
          <strong>Never collected:</strong> summoner name, Riot account, owned or
          selected skins, match or rank data, IP address.
        </p>
      </div>
    </details>
  );
}
