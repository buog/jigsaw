import { ArrowDown, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Turn } from "@shared/chat";
import { insideId } from "@shared/board-id";
import { ErrorText } from "@/components/ErrorText";
import { IconButton } from "@/components/IconButton";
import { Answer } from "./Answer";
import { ShowFlow } from "./ShowFlow";
import { Steps } from "./Steps";
import { MAKE_IT, type LiveTurn } from "./chat-store";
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
  const { turns, busy, waiting, work } = chats.chat;
  // What waits for an answer is one change. Two of them on the same part are better made one after the other.
  const others = chats.all.filter(
    (chat) =>
      chat.id !== openId &&
      (chat.work === "making" || chat.work === "ready") &&
      work?.parts.some((part) => chat.parts.includes(insideId(work.place.id, part))),
  );
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const lastTop = useRef(0);
  const [moreBelow, setMoreBelow] = useState(false);

  function toEnd() {
    following.current = true;
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }
  function onScroll() {
    const box = scroller.current;
    if (!box) return;
    const away = box.scrollHeight - box.scrollTop - box.clientHeight > NEAR_END;
    // Text that was just added also leaves the end further away. Only going up means the reader left it.
    if (!away) following.current = true;
    else if (box.scrollTop < lastTop.current) following.current = false;
    lastTop.current = box.scrollTop;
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
    <div className="relative min-h-0 flex-1">
      <div
        ref={scroller}
        aria-live="polite"
        className="absolute inset-0 overflow-y-auto px-4"
        onScroll={onScroll}
      >
        <div ref={content} className="flex min-h-full flex-col justify-end gap-5 pb-2">
          {turns.map((turn, i) => (
            <ChatTurn
              key={i}
              board={board}
              turn={turn}
              live={busy && i === turns.length - 1}
              // This comes from a button, or by itself for something small. Nobody typed it.
              unasked={turn.question === MAKE_IT}
              // Said once, until the subject changes.
              about={turn.about === aboutBefore(turns, i) ? undefined : turn.about}
            >
              {turn.place && (turn.flow || (!busy && i === turns.length - 1)) && (
                <ShowFlow turn={turn} onShow={() => onShow(turn)} />
              )}
            </ChatTurn>
          ))}
          {openId && work && !busy && (
            <WorkCard
              key={work.state}
              project={board}
              id={openId}
              work={work}
              others={others.map(({ title }) => title)}
              store={store}
            />
          )}
          {openId &&
            waiting.map(({ question }, i) => (
              <div key={i} className="ml-auto flex max-w-[85%] items-center gap-1">
                <IconButton icon={X} label="Do not send" onClick={() => store.dropWaiting(openId, i)} />
                <p className="rounded-lg border border-dashed px-3 py-1.5 whitespace-pre-wrap text-muted-foreground">
                  {question}
                </p>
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
  turn: LiveTurn;
  live: boolean;
  unasked: boolean;
  about?: string;
  children?: ReactNode;
};

function ChatTurn({ board, turn, live, unasked, about, children }: TurnProps) {
  return (
    <section className="space-y-2">
      {!unasked && (
        <div className="ml-auto w-fit max-w-[85%] space-y-1">
          {about && <p className="truncate text-right text-[12px] text-muted-foreground">{about}</p>}
          <p className="ml-auto w-fit rounded-lg bg-muted px-3 py-1.5 whitespace-pre-wrap select-text">
            {turn.question}
          </p>
        </div>
      )}
      <Steps steps={turn.steps} doing={turn.doing} checklist={turn.checklist} live={live} />
      {turn.plan && (
        <div className="rounded-lg border px-3 py-2 select-text">
          <p className="font-medium">{turn.plan.title}</p>
          <p>{turn.plan.what}</p>
        </div>
      )}
      {turn.answer && <Answer board={board} text={turn.answer} />}
      {children}
      {turn.error && <ErrorText>{turn.error}</ErrorText>}
    </section>
  );
}
