import { cn } from "cn";
import { ArrowDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Turn } from "@shared/chat";
import { insideId } from "@shared/board-id";
import { goesOn, STOPPED } from "@shared/chat";
import { CopyButton } from "@/components/CopyButton";
import { ErrorText } from "@/components/ErrorText";
import { IconButton } from "@/components/IconButton";
import { AttachedFiles } from "./AttachedFiles";
import { AllowRunning } from "./AllowRunning";
import { Answer } from "./Answer";
import { doneAfter } from "./done-after";
import { DoneCard } from "./DoneCard";
import { Edits } from "./Edits";
import { fromEnd, stillFollows, type Place } from "./follow-end";
import { LiveLine } from "./LiveLine";
import { NextStep } from "./NextStep";
import { ShowFlow } from "./ShowFlow";
import { Steps } from "./Steps";
import { MAKE_IT } from "./make-it";
import { useReaderScrolls } from "./useReaderScrolls";
import type { LiveTurn } from "./chat-store";
import type { Chats } from "./useChats";
import { WorkCard } from "./WorkCard";

type Props = { chats: Chats; onShow(turn: Turn): void };

/**
 * The newest text is always right above the box you type in, and older text moves up.
 * Scrolling up stops that, until you are back at the end or ask something.
 */
export function ChatThread({ chats, onShow }: Props) {
  const { store, project: board, openId } = chats;
  const { turns, busy, waiting, work, past = [] } = chats.chat;
  const changes = work ? [...past, work] : past;
  // Two unfinished changes to the same part are better made one after the other.
  const others = chats.all.filter(
    (chat) =>
      chat.id !== openId &&
      (chat.work === "making" || chat.work === "ready") &&
      work?.parts.some((part) => chat.parts.includes(insideId(work.place.id, part))),
  );
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const last = useRef<Place>({ top: 0, height: 0, view: 0 });
  const byReader = useReaderScrolls(scroller);
  const [moreBelow, setMoreBelow] = useState(false);

  function toEnd() {
    following.current = true;
    const box = scroller.current;
    if (!box) return;
    box.scrollTo({ top: box.scrollHeight });
    last.current = placeOf(box);
  }
  function onScroll() {
    const box = scroller.current;
    if (!box) return;
    const now = placeOf(box);
    following.current = stillFollows(following.current, now, last.current, byReader());
    last.current = now;
    setMoreBelow(!following.current && fromEnd(now) > 0);
  }
  useLayoutEffect(toEnd, [turns.length, waiting.length]);
  // The line that says what Claude does makes way for how it ended. For a moment the text is shorter, which moves it up.
  useLayoutEffect(() => {
    if (following.current) toEnd();
  }, [busy]);
  useEffect(() => {
    // Also sees a wider panel, a taller box to type in, and code that opens in an answer.
    const sizes = new ResizeObserver(() => following.current && toEnd());
    if (scroller.current) sizes.observe(scroller.current);
    if (content.current) sizes.observe(content.current);
    return () => sizes.disconnect();
  }, []);

  return (
    <div className="relative min-h-0 flex-1 @container-size">
      <div
        ref={scroller}
        aria-live="polite"
        className="absolute inset-0 overflow-y-auto overscroll-none"
        onScroll={onScroll}
      >
        <div
          ref={content}
          className="mx-auto flex min-h-full max-w-[720px] flex-col justify-end gap-5 px-6 pb-2 text-[14px] leading-6"
        >
          {turns.map((turn, i) => (
            <ChatTurn
              key={i}
              board={board}
              chat={openId}
              turn={turn}
              live={busy && i === turns.length - 1}
              last={i === turns.length - 1}
              // This comes from a button, or by itself. Nobody typed it.
              unasked={turn.question === MAKE_IT}
              // Said once, until the subject changes.
              about={turn.about === aboutBefore(turns, i) ? undefined : turn.about}
            >
              {turn.place && (turn.flow || (!busy && i === turns.length - 1)) && (
                <ShowFlow turn={turn} onShow={() => onShow(turn)} />
              )}
              {openId &&
                doneAfter(turns, i, changes).map((one) => (
                  <DoneCard
                    key={one.copy ?? ""}
                    project={board}
                    id={openId}
                    work={one}
                    last={i === turns.length - 1}
                    store={store}
                  />
                ))}
              {turn.asksToRun && !busy && i === turns.length - 1 && (
                <AllowRunning project={board} store={store} />
              )}
              {openId && turn.next && !busy && i === turns.length - 1 && (
                <NextStep
                  next={turn.next}
                  onReply={(reply) => store.ask(reply)}
                  onNotNow={() => store.notNow(openId)}
                />
              )}
              {/* Old news as soon as something else is asked. */}
              {turn.unchanged && i === turns.length - 1 && (
                <p className="text-muted-foreground">Nothing was changed.</p>
              )}
            </ChatTurn>
          ))}
          {openId && work && !busy && (work.state === "planned" || goesOn(work)) && (
            <WorkCard
              key={`${work.copy} ${work.state}`}
              project={board}
              id={openId}
              work={work}
              others={others.map(({ title }) => title)}
              store={store}
            />
          )}
          {waiting.map(({ question, files }, i) => (
            <Message key={i} board={board} chat={null} question={question} files={files} />
          ))}
        </div>
      </div>
      {moreBelow && (
        <div className="absolute inset-x-0 bottom-1 flex justify-center">
          <IconButton
            icon={ArrowDown}
            label="Go to the end"
            variant="default"
            className="rounded-full"
            onClick={toEnd}
          />
        </div>
      )}
    </div>
  );
}

const placeOf = (box: HTMLElement): Place => ({
  top: box.scrollTop,
  height: box.scrollHeight,
  view: box.clientHeight,
});

/** What the last typed message was about. A pressed button is about nothing by itself. */
const aboutBefore = (turns: LiveTurn[], at: number) =>
  turns.slice(0, at).findLast(({ question }) => question !== MAKE_IT)?.about;

type MessageProps = Pick<Turn, "question" | "files" | "about"> & { board: string; chat: string | null };

function Message({ board, chat, question, files, about }: MessageProps) {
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

function ChatTurn({ board, chat, turn, live, last, unasked, about, children }: TurnProps) {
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
