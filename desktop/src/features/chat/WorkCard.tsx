import { useState } from "react";
import type { Work } from "@shared/chat";
import { errorMessage } from "@shared/errors";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import type { ChatStore } from "./chat-store";
import { MAKE_IT } from "./chat-store";
import { WorkCode } from "./WorkCode";

type Props = {
  project: string;
  id: string;
  work: Work;
  /** Other changes that are not kept yet and touch the same parts. */
  others: string[];
  store: ChatStore;
};

/** What the person can do with a change now. It is the last thing in its chat. */
export function WorkCard({ project, id, work, others, store }: Props) {
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [clash, setClash] = useState<string[] | null>(null);
  const { state, files } = work;

  async function settle(keep: boolean) {
    setBusy(true);
    setProblem("");
    try {
      setClash(await store.settle(id, keep));
    } catch (e) {
      setProblem(errorMessage(e));
    }
    setBusy(false);
  }
  if (state === "making") return null;
  // Nobody counted the files of what broke off.
  const code = (files > 0 || state === "stopped") && (
    <Button size="sm" variant="ghost" onClick={() => setReading(true)}>
      See the code
    </Button>
  );
  return (
    <div className="space-y-2">
      {state === "planned" && (
        <>
          {others.length > 0 && (
            <p className="text-muted-foreground">
              “{others[0]}” changes the same part. Keep or undo that first, so this one can build on it.
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" onClick={() => store.ask(MAKE_IT, true)}>
              {others.length ? "Make it anyway" : MAKE_IT}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void settle(false)}>
              Not now
            </Button>
          </div>
        </>
      )}
      {(state === "ready" || state === "stopped") && (
        <>
          <p className="text-muted-foreground">
            {state === "stopped"
              ? "What was done so far is in a copy."
              : `${files === 1 ? "1 file" : `${files} files`} changed in a copy. Not tested yet.`}
          </p>
          {clash ? (
            <>
              <p>
                Nothing was kept. You changed the same lines in {clash.join(", ")} since. Claude can make the
                change again on your latest code.
              </p>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" onClick={() => store.ask("Make it again on my latest code", "again")}>
                  Make it again
                </Button>
                <Button size="sm" variant="outline" disabled={busy} onClick={() => void settle(false)}>
                  Undo
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {state === "stopped" ? (
                <Button size="sm" onClick={() => store.ask("Go on")}>
                  Go on
                </Button>
              ) : (
                <Button size="sm" disabled={busy} onClick={() => void settle(true)}>
                  Keep
                </Button>
              )}
              <Button size="sm" variant="outline" disabled={busy} onClick={() => void settle(false)}>
                Undo
              </Button>
              {code}
            </div>
          )}
        </>
      )}
      {state === "undone" && !files && <p className="text-muted-foreground">Not made.</p>}
      {(state === "kept" || state === "undone") && files > 0 && (
        <>
          <p className="text-muted-foreground">
            {state === "kept"
              ? "Kept. It is in your folder now, not committed yet."
              : "Undone. Your folder is as it was."}
            {clash &&
              ` You changed the same lines in ${clash.join(", ")} since, so this has to be done by hand.`}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void settle(state === "undone")}
            >
              {state === "kept" ? "Undo" : "Keep it after all"}
            </Button>
            {code}
          </div>
        </>
      )}
      {problem && <ErrorText>{problem}</ErrorText>}
      {reading && <WorkCode project={project} id={id} title={work.title} onClose={() => setReading(false)} />}
    </div>
  );
}
