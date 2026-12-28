import { useCallback, useEffect, useState } from "react";
import type { Setup } from "@shared/settings";
import { call } from "@/lib/helper";

const CHECK_EVERY_MS = 2000;

/** Whether Claude can be used. Keeps looking until it can, as people may sign in elsewhere. */
export function useSetup() {
  const [setup, setSetup] = useState<Setup>();
  const ready = !!setup?.signedIn;
  // If it cannot be told, drawing says what is wrong.
  const check = useCallback(() => call("setup", {}).then(setSetup, () => setSetup({ signedIn: true })), []);
  useEffect(() => {
    if (ready) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    // Waits for each answer, as Claude Code can take a while the first time it is started.
    const keepChecking = () =>
      void check().then(() => {
        if (!stopped) timer = setTimeout(keepChecking, CHECK_EVERY_MS);
      });
    keepChecking();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [ready, check]);
  return { setup, ready, check };
}
