import { MemoryRouter } from "react-router-dom";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { api, companionApi, onboardingApi } = vi.hoisted(() => {
  const set = () => vi.fn(async () => {});
  return {
    api: {
      getStatus: async () => "connected",
      onStatus: () => () => {},
      getSummonerIcon: async () => null,
      onSummonerIcon: () => () => {},
      getPhase: async () => "None",
      onPhase: () => () => {},
      getIncludeDefault: async () => false,
      setIncludeDefault: set(),
      getAutoRoll: async () => true,
      setAutoRoll: set(),
      getPerformanceMode: async () => false,
      setPerformanceMode: set(),
      getOpenAtLogin: vi.fn(async () => true),
      setOpenAtLogin: set(),
      getHistorySettings: async () => ({
        historyEnabled: true,
        historySize: 5,
      }),
      setHistorySettings: set(),
      getAutoAcceptMatch: async () => false,
      setAutoAcceptMatch: set(),
      getWardAutoRoll: async () => false,
      setWardAutoRoll: set(),
    },
    companionApi: {
      getEnabled: async () => false,
      setEnabled: set(),
      getHotkeysEnabled: async () => true,
      setHotkeysEnabled: set(),
    },
    onboardingApi: {
      getState: async () => ({ welcomeCompleted: true }),
      markCompleted: async () => ({ welcomeCompleted: true }),
      reset: async () => ({ welcomeCompleted: false }),
    },
  };
});
vi.mock("@/features/api", () => ({ api, companionApi, onboardingApi }));

import Settings from "@/pages/Settings/Settings";
import { useOnboarding } from "@/features/onboarding/useOnboarding";

const toggle = (name: string) => screen.getByRole("switch", { name });
const flip = (name: string) => fireEvent.click(toggle(name));

// Posee par le build.
vi.stubGlobal("__APP_VERSION__", "0.0.0");

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  Object.assign(window.lcu, { getTelemetryConsent: async () => false });
});
afterEach(cleanup);

describe("reglages", () => {
  it("met le sidecar en premier et envoie chaque choix", async () => {
    await act(async () => {
      render(<Settings />, { wrapper: MemoryRouter });
    });
    const titles = screen.getAllByRole("heading", { level: 2 });
    expect(titles.map((h) => h.textContent)).toEqual([
      "In champion select",
      "Rolls",
      "Rooms",
      "App",
    ]);
    expect(screen.getAllByRole("switch")[0]).toBe(toggle("Companion window"));

    // Les raccourcis n'existent qu'avec le sidecar.
    expect(toggle("Companion shortcuts")).toBeDisabled();
    flip("Companion window");
    expect(companionApi.setEnabled).toHaveBeenCalledWith(true);
    flip("Companion shortcuts");
    expect(companionApi.setHotkeysEnabled).toHaveBeenCalledWith(false);

    flip("Auto-accept match");
    expect(api.setAutoAcceptMatch).toHaveBeenCalledWith(true);
    flip("Auto-roll");
    expect(api.setAutoRoll).toHaveBeenCalledWith(false);
    flip("Include the base skin");
    expect(api.setIncludeDefault).toHaveBeenCalledWith(true);
    flip("Auto-roll ward skin");
    expect(api.setWardAutoRoll).toHaveBeenCalledWith(true);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "8" } });
    expect(api.setHistorySettings).toHaveBeenCalledWith({ historySize: 8 });
    flip("Avoid recent skins");
    expect(api.setHistorySettings).toHaveBeenCalledWith({
      historyEnabled: false,
    });
    expect(screen.getByRole("combobox")).toBeDisabled();
    flip("Low spec mode");
    expect(api.setPerformanceMode).toHaveBeenCalledWith(true);
    flip("Start with Windows");
    expect(api.setOpenAtLogin).toHaveBeenCalledWith(false);
    flip("Invitation sound");

    // Relus au prochain lancement.
    expect({ ...localStorage }).toEqual({
      "pref-autoRoll": "false",
      "pref-includeDefault": "true",
      "pref-performanceMode": "true",
      "pref-notificationSound": "false",
    });
  });

  it("se met a jour quand l'accueil rejoue se ferme", async () => {
    let onboarding!: ReturnType<typeof useOnboarding>;
    function Page() {
      onboarding = useOnboarding();
      return <Settings />;
    }
    await act(async () => {
      render(<Page />, { wrapper: MemoryRouter });
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Show" }));
    });
    api.getOpenAtLogin.mockResolvedValue(false);
    await act(async () => {
      await onboarding.markCompleted("welcomeCompleted");
      window.dispatchEvent(
        new CustomEvent("telemetry-consent-changed", {
          detail: { enabled: true },
        })
      );
    });
    expect(toggle("Start with Windows")).not.toBeChecked();
    expect(toggle("Share anonymous usage data")).toBeChecked();
  });
});
