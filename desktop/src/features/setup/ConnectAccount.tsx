import { useState } from "react";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { KeyField } from "../settings/KeyField";
import { useApiKey } from "../settings/useApiKey";
import { useSettings } from "../settings/useSettings";
import { useTask } from "./useTask";

/** Asks how Claude is paid for: with a plan, by signing in, or with an API key. */
export function ConnectAccount({ onDone }: { onDone(): Promise<void> }) {
  const { change } = useSettings();
  const key = useApiKey();
  const [askingKey, setAskingKey] = useState(false);

  const login = useTask(async () => {
    setAskingKey(false);
    await change({ runOn: "login" });
    // Someone who used Claude Code before may still be signed in.
    if (!(await call("setup", {})).signedIn) await call("signIn", {});
    await onDone();
  });
  const withKey = useTask(() => change({ runOn: "key" }).then(onDone));
  const problem = login.problem || key.problem || withKey.problem;

  return (
    <div className="space-y-2">
      {/* Stays usable while waiting, in case the browser was closed. */}
      <Button className="w-full" disabled={withKey.busy} onClick={login.run}>
        {login.busy ? "Open the browser again" : "Sign in with your Claude plan"}
      </Button>
      {login.busy && (
        <p role="status" className="text-[12px] text-muted-foreground">
          Finish in your browser, then come back here.
        </p>
      )}
      {askingKey && !key.ending ? (
        <div className="pt-1">
          <KeyField
            saving={key.saving}
            onSave={(text) => void key.save(text).then((saved) => saved && withKey.run())}
          />
        </div>
      ) : (
        <Button
          variant="outline"
          className="w-full shadow-none"
          disabled={withKey.busy}
          // A key that was saved before need not be given again.
          onClick={() => (key.ending ? withKey.run() : setAskingKey(true))}
        >
          Use an API key
        </Button>
      )}
      {problem && <ErrorText className="text-[12px]">{problem}</ErrorText>}
    </div>
  );
}
