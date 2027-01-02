import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Setup } from "@shared/settings";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { useSettings } from "../settings/useSettings";
import { useTask } from "./useTask";

/** After this long, a download may be stuck. */
const LONG_WAIT_MS = 60_000;

type SetUpClaudeProps = { setup: Setup; onDone(): Promise<void> };

/**
 * For someone new: signs in to Claude. Claude Code is downloaded meanwhile if this computer does not have it, and that only
 * shows if someone has to wait for it or it fails. An API key goes in Settings.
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

  // One may be going on from before a reload.
  const started = useRef(false);
  const missing = !setup.installed && !setup.installing;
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

  function start() {
    if (setup.installed) return signIn.run();
    setEarly(true);
    if (install.problem) install.run();
  }

  if (signIn.busy)
    return (
      <Waiting text="Sign in to Claude in your browser">
        {/* In case the browser was closed. */}
        <Again label="Open again" onClick={signIn.run} />
      </Waiting>
    );
  // Someone who gave an API key in Settings has nothing to click.
  const waiting = !setup.installed && (early || setup.signedIn);
  if (waiting && !install.problem)
    return (
      <Waiting text={early ? "Opening your browser" : "Getting ready"}>
        <AfterLongWait>
          <Again label="Try again" onClick={install.run} />
        </AfterLongWait>
      </Waiting>
    );
  const problem = signIn.problem || (waiting && install.problem);
  return (
    <div className="space-y-3">
      <Button
        variant="outline"
        className="h-9 w-full text-[13px] font-normal shadow-none"
        onClick={waiting ? install.run : start}
      >
        {waiting ? "Try again" : "Sign in with Claude"}
      </Button>
      {problem && <ErrorText className="text-[12px]">{problem}</ErrorText>}
    </div>
  );
}

function Waiting({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="flex h-9 items-center justify-between">
      <span role="status" className="flex items-center gap-2">
        <LoaderCircle className="size-3.5 animate-spin text-muted-foreground" aria-hidden />
        {text}
      </span>
      {children}
    </div>
  );
}

function Again({ label, onClick }: { label: string; onClick(): void }) {
  return (
    <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={onClick}>
      {label}
    </Button>
  );
}

function AfterLongWait({ children }: { children: React.ReactNode }) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLong(true), LONG_WAIT_MS);
    return () => clearTimeout(timer);
  }, []);
  return long && children;
}
