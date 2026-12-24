import { useState } from "react";
import { AnimatePresence, MotionGlobalConfig } from "framer-motion";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getOpenAtLogin: vi.fn(async () => true),
  setOpenAtLogin: vi.fn(async () => {}),
  openExternal: vi.fn(async () => {}),
}));
vi.mock("@/features/api", () => ({ api }));

import { WelcomeFlow } from "@/components/onboarding/WelcomeFlow";

const setTelemetry = vi.fn<(enabled: boolean) => Promise<boolean>>(
  async () => true
);
let telemetry = false;

beforeEach(() => {
  MotionGlobalConfig.skipAnimations = true;
  telemetry = false;
  vi.clearAllMocks();
  Object.assign(window.lcu, {
    getTelemetryConsent: async () => telemetry,
    setTelemetryConsent: setTelemetry,
  });
});
afterEach(() => {
  MotionGlobalConfig.skipAnimations = false;
  cleanup();
});

/** Comme AppShell : l'accueil disparait quand il a fini. */
function App() {
  const [open, setOpen] = useState(true);
  return (
    <AnimatePresence>
      {open && <WelcomeFlow onDone={() => setOpen(false)} />}
    </AnimatePresence>
  );
}

const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const toggle = (name: string) => screen.getByRole("switch", { name });
const closed = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

describe("accueil", () => {
  it("laisse la telemetrie coupee et Windows tel quel si on ne touche a rien", async () => {
    render(<App />);
    press("Continue");
    expect(toggle("Start with Windows")).toBeChecked();
    expect(toggle("Share anonymous usage data")).not.toBeChecked();
    press("Start");
    await closed();
    expect(setTelemetry).toHaveBeenCalledWith(false);
    expect(api.setOpenAtLogin).not.toHaveBeenCalled();
  });

  it("n'enregistre rien quand on ferme sans Start", async () => {
    render(<App />);
    press("Continue");
    fireEvent.click(toggle("Share anonymous usage data"));
    fireEvent.click(toggle("Start with Windows"));
    fireEvent.keyDown(window, { key: "Escape" });
    await closed();
    expect(setTelemetry).not.toHaveBeenCalled();
    expect(api.setOpenAtLogin).not.toHaveBeenCalled();
  });

  it("montre les choix deja faits quand on le rejoue", async () => {
    telemetry = true;
    api.getOpenAtLogin.mockResolvedValueOnce(false);
    render(<App />);
    press("Continue");
    await waitFor(() =>
      expect(toggle("Share anonymous usage data")).toBeChecked()
    );
    expect(toggle("Start with Windows")).not.toBeChecked();
    fireEvent.click(toggle("Start with Windows"));
    press("Start");
    await closed();
    expect(api.setOpenAtLogin).toHaveBeenCalledWith(true);
    expect(setTelemetry).toHaveBeenCalledWith(true);
  });

  // framer-motion garderait sinon la fenetre, invisible, devant toute l'app.
  it("disparait aussi apres un retour en arriere", async () => {
    render(<App />);
    press("Continue");
    press("Back");
    press("Continue");
    press("Start");
    await closed();
  });
});
