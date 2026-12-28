import { useEffect, useState } from "react";
import type { Setup } from "@shared/settings";
import { call } from "@/lib/helper";

const CHECK_EVERY_MS = 2000;
const READY: Setup = { installed: true, signedIn: true };

/** What Claude still needs. Keeps looking until nothing is missing, as people may do a step elsewhere. */
export function useSetup() {
  const [setup, setSetup] = useState<Setup>();
  const ready = !!setup && setup.installed && setup.signedIn;
  useEffect(() => {
    if (ready) return;
    // If it cannot be told, drawing says what is wrong.
    const check = () => call("setup", {}).then(setSetup, () => setSetup(READY));
    void check();
    const timer = setInterval(() => void check(), CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [ready]);
  return { setup, ready };
}
