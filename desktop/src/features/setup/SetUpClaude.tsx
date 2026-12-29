import { useEffect, useRef, useState } from "react";
import type { Setup } from "@shared/settings";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { useSettings } from "../settings/useSettings";
import { InstallProgress } from "./InstallProgress";
import { useTask } from "./useTask";

type SetUpClaudeProps = { setup: Setup; onDone(): Promise<void> };

/**
 * For someone new: signs in to Claude, while Claude Code is downloaded if this Mac does not have it. It makes way once
 * done. An API key goes in Settings.
 */
export function SetUpClaude({ setup, onDone }: SetUpClaudeProps) {
  const { change } = useSettings();
  const install = useTask(() => call("installClaude", {}).then(onDone));
  const signIn = useTask(async () => {
    await change({ runOn: "login" });
    // Someone who used Claude Code before may still be signed in.
    if (!(await call("setup", {})).signedIn) await call("signIn", {});
    await onDone();
  });
  /** Someone clicked before Claude Code was there. */
  const [early, setEarly] = useState(false);
  const waiting = early && !setup.installed;

  // Nothing works without Claude Code, so it is not asked about. One may be going on from before a reload.
  const started = useRef(false);
  const missing = !setup.installed && setup.arrived === undefined;
  useEffect(() => {
    if (!missing || started.current) return;
    started.current = true;
    install.run();
  }, [missing, install]);

  const continued = useRef(false);
  useEffect(() => {
    if (!early || !setup.installed || continued.current) return;
    continued.current = true;
    signIn.run();
  }, [early, setup.installed, signIn]);

  // Someone who gave an API key in Settings only waits for Claude Code.
  const hasKey = setup.signedIn && !setup.installed;
  return (
    <div className="space-y-4">
      {signIn.busy ? (
        <div className="flex h-9 items-center justify-between">
          <span role="status">Sign in to Claude in your browser</span>
          {/* In case the browser was closed. */}
          <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={signIn.run}>
            Open again
          </Button>
        </div>
      ) : (
        !hasKey && (
          <Button
            variant="outline"
            className="h-9 w-full text-[13px] font-normal shadow-none"
            disabled={waiting}
            onClick={() => (setup.installed ? signIn.run() : setEarly(true))}
          >
            {waiting ? "Your browser opens in a moment" : "Sign in with Claude"}
          </Button>
        )
      )}
      {signIn.problem && <ErrorText className="text-[12px]">{signIn.problem}</ErrorText>}
      {!setup.installed && (
        <InstallProgress
          arrived={setup.arrived ?? null}
          problem={install.problem}
          onStartOver={install.run}
        />
      )}
    </div>
  );
}
