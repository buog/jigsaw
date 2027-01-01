import { cn } from "cn";
import type { ReactNode } from "react";
import { STOPPED, type Turn } from "@shared/chat";
import { CopyButton } from "@/components/CopyButton";
import { ErrorText } from "@/components/ErrorText";
import { Answer } from "./Answer";
import { AttachedFiles } from "./AttachedFiles";
import type { LiveTurn } from "./chat-store";
import { Edits } from "./Edits";
import { LiveLine } from "./LiveLine";
import { Steps } from "./Steps";

type MessageProps = Pick<Turn, "question" | "files" | "about"> & { board: string; chat: string | null };

/** What the person sent, and what it was about. */
export function Message({ board, chat, question, files, about }: MessageProps) {
  return (
    <div className="ml-auto w-fit max-w-[85%] space-y-1">
      {about && <p className="truncate text-right text-[12px] text-muted-foreground">{about}</p>}
      {files && <AttachedFiles project={board} chat={chat} files={files} className="justify-end pb-1" />}
      <p className="ml-auto w-fit rounded-lg bg-muted px-3 py-1.5 whitespace-pre-wrap select-text">
        {question}
      </p>
    </div>
  );
}

type TurnProps = {
  board: string;
  chat: string | null;
  turn: LiveTurn;
  live: boolean;
  last: boolean;
  unasked: boolean;
  about?: string;
  children?: ReactNode;
};

/** A message with all that came of it. What can be done next comes as children. */
export function ChatTurn({ board, chat, turn, live, last, unasked, about, children }: TurnProps) {
  return (
    <section className="group/turn space-y-2">
      {!unasked && (
        <Message board={board} chat={chat} question={turn.question} files={turn.files} about={about} />
      )}
      <Steps steps={turn.steps} checklist={turn.checklist} live={live} last={last} />
      {live && turn.edits && <Edits edits={turn.edits} />}
      {turn.plan && (
        <div className="rounded-lg border px-3 py-2 select-text">
          <p className="font-medium">{turn.plan.title}</p>
          <p>{turn.plan.what}</p>
          {turn.plan.decide && <p className="mt-1.5">{turn.plan.decide}</p>}
        </div>
      )}
      {turn.answer && <Answer board={board} text={turn.answer} />}
      {live && turn.startedAt && (
        <LiveLine
          doing={turn.doing ?? (turn.answer ? "Writing" : "Working")}
          steps={turn.steps}
          startedAt={turn.startedAt}
          tokens={turn.tokens}
        />
      )}
      {children}
      {turn.error === STOPPED ? (
        // The person did that, so nothing went wrong.
        <p className="text-muted-foreground">{STOPPED}</p>
      ) : (
        turn.error && <ErrorText>{turn.error}</ErrorText>
      )}
      {turn.answer && !live && (
        <CopyButton
          text={turn.answer}
          label="Copy answer"
          className={cn(
            "-ml-1 flex text-muted-foreground",
            !last && "opacity-0 group-hover/turn:opacity-100 focus-visible:opacity-100",
          )}
        />
      )}
    </section>
  );
}
