import { createContext, use } from "react";
import type { Settings } from "@shared/settings";

type SettingsState = {
  /** Undefined until they are read. */
  settings?: Settings;
  /** Why the last change was not kept. */
  problem: string;
  /** Done once it is saved. False if that failed. */
  change(change: Partial<Settings>): Promise<boolean>;
  /** Shows the settings. */
  open(): void;
};

export const SettingsContext = createContext<SettingsState | null>(null);

export function useSettings() {
  const state = use(SettingsContext);
  if (!state) throw new Error("Settings are only known inside SettingsProvider.");
  return state;
}
