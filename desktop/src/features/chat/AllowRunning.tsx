import { useState } from "react";
import { rootId } from "@shared/board-id";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { useSettings } from "../settings/useSettings";
import type { ChatStore } from "./chat-store";

/** Asks once for each project whether Claude may run its checks. They are code of the project, so only a person decides. */
export function AllowRunning({ project, store }: { project: string; store: ChatStore }) {
  const { settings, problem, change } = useSettings();
  const [busy, setBusy] = useState(false);
  const id = rootId(project);
  if (!settings || settings.runsChecks.includes(id)) return null;

  async function allow() {
    setBusy(true);
    const saved = await change({ runsChecks: [...settings!.runsChecks, id] });
    setBusy(false);
    if (saved) store.ask("Yes, run the tests");
  }
  return (
    <div className="space-y-2">
      <p>Let Claude run the tests and checks of this project?</p>
      <p className="text-[13px] text-muted-foreground">
        They run in a copy that is thrown away, without internet and without access to your other files. You
        can change this in Settings.
      </p>
      <Button size="sm" disabled={busy} onClick={() => void allow()}>
        Allow and run
      </Button>
      {problem && <ErrorText>{problem}</ErrorText>}
    </div>
  );
}
