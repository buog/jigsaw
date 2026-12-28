import { useState } from "react";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { KeyField } from "../settings/KeyField";
import { useApiKey } from "../settings/useApiKey";
import { useSettings } from "../settings/useSettings";
import { useTask } from "./useTask";

/** Both ways look the same, as neither is the better one. */
const WAY = "h-9 text-[13px] font-normal shadow-none";

/** For someone new: connects Claude with a plan or an API key, and shows what comes next. It makes way once done. */
export function SetUpClaude({ onDone }: { onDone(): Promise<void> }) {
  const { change } = useSettings();
  const key = useApiKey();
  const [askingKey, setAskingKey] = useState(false);

  const login = useTask(async () => {
    setAskingKey(false);
    await change({ runOn: "login" });
    // Someone who uses Claude Code may be signed in already.
    if (!(await call("setup", {})).signedIn) await call("signIn", {});
    await onDone();
  });
  const withKey = useTask(() => change({ runOn: "key" }).then(onDone));
  const problem = login.problem || key.problem || withKey.problem;

  return (
    <ol className="space-y-4">
      <li aria-current="step">
        <span className="font-medium">Connect Claude</span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {/* Stays usable while waiting, in case the browser was closed. */}
          <Button variant="outline" className={WAY} disabled={withKey.busy} onClick={login.run}>
            {login.busy ? "Open browser again" : "Sign in with Claude"}
          </Button>
          <Button
            variant="outline"
            className={WAY}
            disabled={withKey.busy}
            aria-expanded={askingKey}
            // A key that was saved before need not be given again.
            onClick={() => (key.ending ? withKey.run() : setAskingKey(true))}
          >
            Use an API key
          </Button>
        </div>
        {askingKey && !key.ending && (
          <div className="mt-2">
            <KeyField
              saving={key.saving}
              onSave={(text) => void key.save(text).then((saved) => saved && withKey.run())}
            />
          </div>
        )}
        {login.busy && !askingKey && (
          <p role="status" className="mt-2 text-[12px] text-muted-foreground">
            Continue in your browser
          </p>
        )}
        {problem && <ErrorText className="mt-2 text-[12px]">{problem}</ErrorText>}
      </li>
      <li className="text-muted-foreground">Open a project</li>
    </ol>
  );
}
