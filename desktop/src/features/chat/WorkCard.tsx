import { useState } from "react";
import type { Work } from "@shared/chat";
import { errorMessage } from "@shared/errors";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import type { ChatStore } from "./chat-store";
import { MAKE_IT } from "./make-it";
import { WorkCode } from "./WorkCode";
import { WorkFiles } from "./WorkFiles";

type Props = {
  project: string;
  id: string;
  work: Work;
  /** Other changes that are not done yet and touch the same parts. */
  others: string[];
  store: ChatStore;
};

/** What the person has to decide about a change that is not in their folder yet. It is the last thing in its chat. */
export function WorkCard({ project, id, work, others, store }: Props) {
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [late, setLate] = useState<string[]>();
  const { state, copy } = work;
  const clash = late ?? work.clash;

  async function settle(keep: boolean) {
    setBusy(true);
    setProblem("");
    try {
      setLate((await store.settle(id, keep, copy)) ?? undefined);
    } catch (e) {
      setProblem(errorMessage(e));
    }
    setBusy(false);
  }
  const drop = (
    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void settle(false)}>
      {state === "planned" ? "Not now" : "Drop it"}
    </Button>
  );
  return (
    <div className="space-y-2">
      {state === "planned" ? (
        <>
          {others.length > 0 && (
            <p className="text-muted-foreground">
              “{others[0]}” changes the same part. Finish that first, so this one can build on it.
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" onClick={() => store.ask(MAKE_IT, { make: true })}>
              {others.length ? "Make it anyway" : MAKE_IT}
            </Button>
            {drop}
          </div>
        </>
      ) : (
        <>
          <WorkFiles project={project} id={id} copy={copy} />
          <p className="text-muted-foreground">
            {clash
              ? `This is not in your folder. You changed the same lines in ${clash.join(", ")} meanwhile. Claude can make it again on your latest code.`
              : state === "stopped"
                ? "What was done so far is in a copy, not in your folder."
                : "This is in a copy, not in your folder yet."}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {clash ? (
              <Button
                size="sm"
                onClick={() => store.ask("Make it again on my latest code", { make: "again" })}
              >
                Make it again
              </Button>
            ) : state === "stopped" ? (
              <Button size="sm" onClick={() => store.ask("Go on")}>
                Go on
              </Button>
            ) : (
              <Button size="sm" disabled={busy} onClick={() => void settle(true)}>
                Put it in my folder
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setReading(true)}>
              See the code
            </Button>
            {drop}
          </div>
        </>
      )}
      {problem && <ErrorText>{problem}</ErrorText>}
      {reading && (
        <WorkCode
          project={project}
          id={id}
          copy={copy}
          title={work.title}
          onClose={() => setReading(false)}
        />
      )}
    </div>
  );
}
