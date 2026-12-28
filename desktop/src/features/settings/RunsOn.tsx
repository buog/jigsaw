import { useState } from "react";
import type { Settings } from "@shared/settings";
import { call } from "@/lib/helper";
import { Choice } from "@/components/Choice";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { useTask } from "../setup/useTask";
import { KeyField } from "./KeyField";
import { useAccount } from "./useAccount";
import { useApiKey } from "./useApiKey";
import { useSettings } from "./useSettings";

const WAYS: { id: Settings["runOn"]; name: string }[] = [
  { id: "login", name: "My Claude Code" },
  { id: "key", name: "API key" },
];

/** Whether Claude runs on the person's own Claude Code login or on an API key. */
export function RunsOn({ now }: { now: Settings["runOn"] }) {
  const { change } = useSettings();
  const account = useAccount();
  const key = useApiKey();
  const signIn = useTask(() => call("signIn", {}).then(account.check));
  const [shown, setShown] = useState(now);

  const { problem } = shown === "key" ? key : signIn;

  function choose(way: Settings["runOn"]) {
    setShown(way);
    // Without a key nothing would work, so that waits until there is one.
    if (way === "login" || key.ending) change({ runOn: way });
  }
  return (
    <div className="py-3">
      <div className="mb-2 font-medium">Run Claude with</div>
      <Choice label="Run Claude with" choices={WAYS} value={shown} onChange={choose} />
      <div className="mt-2 text-[12px] text-muted-foreground">
        {shown === "login" ? (
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 wrap-break-word">
              {signIn.busy ? "Finish in your browser." : account.text}
            </p>
            {account.signedOut && (
              <Button size="xs" onClick={signIn.run}>
                {signIn.busy ? "Open again" : "Sign in"}
              </Button>
            )}
          </div>
        ) : key.ending ? (
          <div className="flex items-center justify-between">
            <p>Key ending in {key.ending}. Anthropic bills you for what you use.</p>
            <Button
              variant="ghost"
              size="xs"
              onClick={() =>
                void key.remove().then((removed) => {
                  if (removed) choose("login");
                })
              }
            >
              Remove
            </Button>
          </div>
        ) : (
          <KeyField
            saving={key.saving}
            onSave={(text) =>
              void key.save(text).then((saved) => (saved ? change({ runOn: "key" }) : undefined))
            }
          />
        )}
      </div>
      {problem && <ErrorText className="mt-1 text-[12px]">{problem}</ErrorText>}
    </div>
  );
}
