import { useCallback, useEffect, useState } from "react";
import type { Setup } from "@shared/settings";
import { call } from "@/lib/helper";

const CHECK_EVERY_MS = 2000;
/** While Claude Code is being installed, so the bar moves along with it. */
const CHECK_INSTALL_EVERY_MS = 500;
const READY: Setup = { installed: true, signedIn: true };

/** What Claude still needs. Keeps looking until nothing is missing, as people may do a step elsewhere. */
export function useSetup() {
  const [setup, setSetup] = useState<Setup>();
  const ready = !!setup && setup.installed && setup.signedIn;
  const installing = setup?.arrived !== undefined;
  // If it cannot be told, drawing says what is wrong.
  const check = useCallback(() => call("setup", {}).then(setSetup, () => setSetup(READY)), []);
  useEffect(() => {
    if (ready) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    // Waits for each answer, as Claude Code can take a while the first time it is started.
    const keepChecking = () =>
      void check().then(() => {
        if (!stopped) timer = setTimeout(keepChecking, installing ? CHECK_INSTALL_EVERY_MS : CHECK_EVERY_MS);
      });
    keepChecking();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [ready, installing, check]);
  return { setup, ready, check };
}
