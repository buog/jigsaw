import { ArrowDown, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Turn } from "@shared/chat";
import { insideId } from "@shared/board-id";
import { goesOn } from "@shared/chat";
import { ErrorText } from "@/components/ErrorText";
import { IconButton } from "@/components/IconButton";
import { AttachedFiles } from "./AttachedFiles";
import { Answer } from "./Answer";
import { doneAfter } from "./done-after";
import { DoneCard } from "./DoneCard";
import { Edits } from "./Edits";
import { LiveLine } from "./LiveLine";
import { ShowFlow } from "./ShowFlow";
import { Steps } from "./Steps";
import { MAKE_IT } from "./make-it";
import type { LiveTurn } from "./chat-store";
import type { Chats } from "./useChats";
import { WorkCard } from "./WorkCard";

const NEAR_END = 40;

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
  const last = useRef({ top: 0, height: 0 });
  const [moreBelow, setMoreBelow] = useState(false);

  function toEnd() {
    following.current = true;
    const box = scroller.current;
    if (!box) return;
    box.scrollTo({ top: box.scrollHeight });
    last.current = { top: box.scrollTop, height: box.scrollHeight };
  }
  function onScroll() {
    const box = scroller.current;
    if (!box) return;
    const away = box.scrollHeight - box.scrollTop - box.clientHeight > NEAR_END;
    // Text that was just added also leaves the end further away. Only going up means the reader left it, unless
    // something closed, such as the edits of a finished change.
    const { top, height } = last.current;
    if (!away) following.current = true;
    else if (box.scrollTop < top && box.scrollHeight >= height) following.current = false;
    last.current = { top: box.scrollTop, height: box.scrollHeight };
    setMoreBelow(away && !following.current);
  }
  useLayoutEffect(toEnd, [turns.length, waiting.length]);
  useEffect(() => {
    // Also sees a wider panel, a taller box to type in, and code that opens in an answer.
    const sizes = new ResizeObserver(() => following.current && toEnd());
    if (scroller.current) sizes.observe(scroller.current);
    if (content.current) sizes.observe(content.current);
    return () => sizes.disconnect();
  }, []);

  return (
    <div className="relative min-h-0 flex-1 @container-size">
      <div ref={scroller} aria-live="polite" className="absolute inset-0 overflow-y-auto" onScroll={onScroll}>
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
          {openId &&
            waiting.map(({ question, files }, i) => (
              <div key={i} className="ml-auto flex max-w-[85%] items-center gap-1">
                <IconButton icon={X} label="Do not send" onClick={() => store.dropWaiting(openId, i)} />
                <div className="min-w-0 rounded-lg border border-dashed px-3 py-1.5 text-muted-foreground">
                  {files && <AttachedFiles project={board} chat={null} files={files} className="py-1" />}
                  <p className="whitespace-pre-wrap">{question}</p>
                </div>
              </div>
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

/** What the last typed message was about. A pressed button is about nothing by itself. */
const aboutBefore = (turns: LiveTurn[], at: number) =>
  turns.slice(0, at).findLast(({ question }) => question !== MAKE_IT)?.about;

type TurnProps = {
  board: string;
  chat: string | null;
  turn: LiveTurn;
  live: boolean;
  unasked: boolean;
  about?: string;
  children?: ReactNode;
};

function ChatTurn({ board, chat, turn, live, unasked, about, children }: TurnProps) {
  return (
    <section className="space-y-2">
      {!unasked && (
        <div className="ml-auto w-fit max-w-[85%] space-y-1">
          {about && <p className="truncate text-right text-[12px] text-muted-foreground">{about}</p>}
          {turn.files && (
            <AttachedFiles project={board} chat={chat} files={turn.files} className="justify-end pb-1" />
          )}
          <p className="ml-auto w-fit rounded-lg bg-muted px-3 py-1.5 whitespace-pre-wrap select-text">
            {turn.question}
          </p>
        </div>
      )}
      <Steps steps={turn.steps} checklist={turn.checklist} live={live} />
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
        />
      )}
      {children}
      {turn.error && <ErrorText>{turn.error}</ErrorText>}
    </section>
  );
}
