import { useEffect, useState } from "react";
import type { CommitPlan, Work } from "@shared/chat";
import { errorMessage } from "@shared/errors";
import { ErrorText } from "@/components/ErrorText";
import { Modal } from "@/components/Modal";
import { TextInput } from "@/components/TextInput";
import { Button } from "@/components/ui/button";
import { commitNote } from "./commit-note";
import type { ChatStore } from "./chat-store";

const nameOf = (file: string) => file.slice(file.lastIndexOf("/") + 1);

type Props = { id: string; work: Work; store: ChatStore; onClose(): void };

/** Shows what a commit of one change would hold, before it is made. */
export function CommitDialog({ id, work, store, onClose }: Props) {
  const [plan, setPlan] = useState<CommitPlan>();
  const [message, setMessage] = useState(work.title);
  /** Whether files may go along with the other work in them. */
  const [whole, setWhole] = useState(false);
  const [busy, setBusy] = useState(false);
  /** Set when the commit is there, but could not be pushed. */
  const [committed, setCommitted] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    store.planCommit(id, work.copy).then(setPlan, (e: unknown) => setProblem(errorMessage(e)));
  }, [store, id, work.copy]);
  const done = committed || plan?.files.length === 0;
  const ready = !!plan && (whole || !plan.mixed.length) && !busy && message.trim() !== "";

  async function commit(push: boolean) {
    if (!ready) return;
    setBusy(true);
    setProblem("");
    try {
      const notPushed = await store.commit(id, work.copy, message, push, plan?.mixed ?? []);
      if (!notPushed) return onClose();
      setCommitted(true);
      setProblem(notPushed);
    } catch (e) {
      setProblem(errorMessage(e));
      setBusy(false);
    }
  }
  return (
    <Modal
      title={committed ? "Committed, but not pushed" : done ? "Committed already" : "Commit this change"}
      onClose={onClose}
    >
      <div className="mt-3 space-y-3 text-[13px] leading-5">
        {!done && (
          <TextInput
            autoFocus
            value={message}
            label="Message"
            placeholder="What changed"
            onChange={setMessage}
            onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && void commit(false)}
          />
        )}
        {plan && !done && (
          <ul aria-label="Files" className="max-h-40 overflow-y-auto font-mono text-[12px]">
            {plan.files.map((file) => (
              <li key={file} title={file} className="truncate">
                {file}
              </li>
            ))}
          </ul>
        )}
        {plan && !done && plan.mixed.length > 0 && (
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={whole}
              className="mt-1 size-3 shrink-0 accent-foreground"
              onChange={(e) => setWhole(e.target.checked)}
            />
            Also commit my other work in {plan.mixed.map(nameOf).join(", ")}. It is in the same place as this
            change.
          </label>
        )}
        {plan && !committed && <p className="text-muted-foreground">{commitNote(plan)}</p>}
        {problem && <ErrorText>{problem}</ErrorText>}
        <div className="flex justify-end gap-1.5">
          {done ? (
            <Button size="sm" onClick={() => (committed ? onClose() : void commit(false))}>
              OK
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                variant={plan?.to ? "outline" : "default"}
                disabled={!ready}
                onClick={() => void commit(false)}
              >
                Commit
              </Button>
              {plan?.to && (
                <Button size="sm" disabled={!ready} onClick={() => void commit(true)}>
                  Commit and push
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}
