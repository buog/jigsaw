import { useState, type ReactNode } from "react";
import type { Work } from "@shared/chat";
import { errorMessage } from "@shared/errors";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import type { ChatStore } from "./chat-store";
import { WorkCode } from "./WorkCode";
import { WorkFiles } from "./WorkFiles";

type Props = {
  project: string;
  id: string;
  work: Work;
  /** Whether it is the last thing in the chat. Further up, its files are only a click away. */
  last: boolean;
  store: ChatStore;
};

/** A change that is done, below the answer that made it: in the folder, taken out again, or committed. */
export function DoneCard({ project, id, work, last, store }: Props) {
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const { state, files, copy, commit, pushed, tests } = work;

  async function run(what: () => Promise<string[] | null | void>) {
    setBusy(true);
    setProblem("");
    try {
      const clash = await what();
      if (clash)
        setProblem(
          `You changed the same lines in ${clash.join(", ")} since, so this has to be done by hand.`,
        );
    } catch (e) {
      setProblem(errorMessage(e));
    }
    setBusy(false);
  }
  const says = {
    kept: `${files === 1 ? "1 file" : `${files} files`} changed, ${tests ? `tests ${tests}` : "not tested"}`,
    undone: "Undone.",
    committed: `Committed${commit ? ` as ${commit}` : ""}${pushed ? " and pushed" : ""}.`,
  }[state as "kept" | "undone" | "committed"];

  // Its files open where they are listed.
  const listed = last && state === "kept";
  return (
    <div className="space-y-2">
      {listed && <WorkFiles project={project} id={id} copy={copy} />}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5 text-[13px] text-muted-foreground">
        <p className="mr-1">{says}</p>
        {state === "kept" && (
          <Small disabled={busy} onClick={() => void run(() => store.settle(id, false, copy))}>
            Undo
          </Small>
        )}
        {state === "undone" && (
          <Small disabled={busy} onClick={() => void run(() => store.settle(id, true, copy))}>
            Put it back
          </Small>
        )}
        {!listed && <Small onClick={() => setReading(true)}>See the code</Small>}
        {state === "committed" && commit && !pushed && (
          <Small disabled={busy} onClick={() => void run(() => store.push(id, copy))}>
            Push
          </Small>
        )}
        {state === "kept" && (
          <Button
            size="xs"
            variant="outline"
            className="ml-auto px-2.5 text-[12px] text-foreground"
            disabled={busy}
            onClick={() => store.openCommit(id, copy)}
          >
            Commit
          </Button>
        )}
      </div>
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

/** Something to do with a change, as quiet as the text it stands in. */
const Small = (props: { disabled?: boolean; onClick(): void; children: ReactNode }) => (
  <Button
    size="xs"
    variant="ghost"
    className="px-1.5 text-[13px] font-normal text-muted-foreground hover:text-foreground"
    {...props}
  />
);
