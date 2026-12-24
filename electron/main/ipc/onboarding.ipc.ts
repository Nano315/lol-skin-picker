import { ipcMain } from "electron";
import {
  ONBOARDING_KEYS,
  getOnboardingState,
  markOnboardingCompleted,
  resetOnboardingState,
  type OnboardingKey,
  type OnboardingState,
} from "../onboardingState";

export function registerOnboardingIpc() {
  ipcMain.handle("onboarding:getState", async (): Promise<OnboardingState> => {
    return getOnboardingState();
  });

  ipcMain.handle(
    "onboarding:markCompleted",
    async (_e, key: unknown): Promise<OnboardingState> => {
      // Allow-list, so a malicious renderer (compromised or pre-release dev
      // builds) can't flip arbitrary keys.
      if (typeof key !== "string" || !ONBOARDING_KEYS.has(key)) {
        throw new Error(`[onboarding] Invalid key: ${String(key)}`);
      }
      return markOnboardingCompleted(key as OnboardingKey);
    }
  );

  ipcMain.handle("onboarding:reset", async (): Promise<OnboardingState> => {
    return resetOnboardingState();
  });
}
