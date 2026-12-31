import { useEffect, useMemo, useState, type ReactNode } from "react";
import { errorMessage } from "@shared/errors";
import type { Settings } from "@shared/settings";
import { call } from "@/lib/helper";
import { useShortcuts } from "@/lib/useShortcuts";
import { SettingsDialog } from "./SettingsDialog";
import { SettingsContext } from "./useSettings";

/** Keeps the settings for the whole app, and shows them when asked. */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>();
  const [problem, setProblem] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    call("settings", {}).then(setSettings, (e) => setProblem(errorMessage(e)));
  }, []);
  useShortcuts({ "cmd+,": () => setOpen(true) });

  const state = useMemo(
    () => ({
      settings,
      problem,
      change(change: Partial<Settings>) {
        setProblem("");
        return call("saveSettings", change).then(
          (saved) => {
            setSettings(saved);
            return true;
          },
          (e) => {
            setProblem(errorMessage(e));
            return false;
          },
        );
      },
      open: () => setOpen(true),
    }),
    [settings, problem],
  );
  return (
    <SettingsContext value={state}>
      {children}
      {open && <SettingsDialog onClose={() => setOpen(false)} />}
    </SettingsContext>
  );
}
