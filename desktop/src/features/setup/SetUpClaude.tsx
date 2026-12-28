import { useState, type ReactNode } from "react";
import type { Settings, Setup } from "@shared/settings";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { KeyField } from "../settings/KeyField";
import { useApiKey } from "../settings/useApiKey";
import { useSettings } from "../settings/useSettings";
import { useTask } from "./useTask";

/** For someone new: asks how Claude is paid for, and gets Claude Code onto the Mac if needed. It makes way once done. */
export function SetUpClaude({ setup }: { setup: Setup }) {
  const { change } = useSettings();
  const key = useApiKey();
  const [askingKey, setAskingKey] = useState(false);
  const [installing, setInstalling] = useState(false);

  async function getReady(runOn: Settings["runOn"]) {
    await change({ runOn });
    if ((await call("setup", {})).installed) return;
    setInstalling(true);
    try {
      await call("installClaude", {});
    } finally {
      setInstalling(false);
    }
  }
  const login = useTask(async () => {
    setAskingKey(false);
    await getReady("login");
    // Someone who used Claude Code before may still be signed in.
    if (!(await call("setup", {})).signedIn) await call("signIn", {});
  });
  const withKey = useTask(() => getReady("key"));
  const inBrowser = login.busy && !installing;

  return (
    <div>
      <h1 className="text-[18px] font-semibold">Connect Claude</h1>
      <p className="mt-1 text-muted-foreground">
        Claude reads your code and draws it. Choose how to pay for it.
      </p>
      <ul className="mt-4 divide-y rounded-xl border bg-card">
        <Way
          name="Claude plan"
          note={inBrowser ? "Finish in your browser." : "Pro, Max, Team or Enterprise"}
          problem={login.problem}
          action={
            // Stays usable while waiting, in case the browser was closed.
            <Button size="sm" disabled={installing || withKey.busy} onClick={login.run}>
              {inBrowser ? "Open again" : "Sign in"}
            </Button>
          }
        />
        <Way
          name="API key"
          note="From the Claude Console"
          problem={key.problem || withKey.problem}
          action={
            !askingKey && (
              <Button
                size="sm"
                disabled={installing || withKey.busy}
                // A key that was saved before need not be given again.
                onClick={() => (key.ending ? withKey.run() : setAskingKey(true))}
              >
                Use key
              </Button>
            )
          }
        >
          {askingKey && !key.ending && (
            <div className="mt-3">
              <KeyField
                saving={key.saving}
                onSave={(text) =>
                  void key.save(text).then((saved) => {
                    if (!saved) return;
                    setAskingKey(false);
                    withKey.run();
                  })
                }
              />
            </div>
          )}
        </Way>
      </ul>
      {(installing || !setup.installed) && (
        <p role="status" className="mt-3 text-[12px] text-muted-foreground">
          {installing
            ? "Installing Claude Code. This can take a few minutes."
            : "Both also install Claude Code, free from Anthropic."}
        </p>
      )}
    </div>
  );
}

type WayProps = { name: string; note: string; problem: string; action: ReactNode; children?: ReactNode };

const Way = ({ name, note, problem, action, children }: WayProps) => (
  <li className="p-4">
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="font-medium">{name}</div>
        <p className="text-[12px] text-muted-foreground">{note}</p>
      </div>
      {action}
    </div>
    {children}
    {problem && <ErrorText className="mt-2 text-[12px]">{problem}</ErrorText>}
  </li>
);
