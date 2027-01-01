import { ArrowDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { insideId } from "@shared/board-id";
import { goesOn, type Turn } from "@shared/chat";
import { IconButton } from "@/components/IconButton";
import { AllowRunning } from "./AllowRunning";
import { ChatTurn, Message } from "./ChatTurn";
import { doneAfter } from "./done-after";
import { DoneCard } from "./DoneCard";
import { fromEnd, stillFollows, type Place } from "./follow-end";
import { NextStep } from "./NextStep";
import { ShowFlow } from "./ShowFlow";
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
  const lastPlace = useRef<Place>({ top: 0, height: 0, view: 0 });
  const byReader = useReaderScrolls(scroller);
  const [moreBelow, setMoreBelow] = useState(false);

  function toEnd() {
    following.current = true;
    const box = scroller.current;
    if (!box) return;
    box.scrollTo({ top: box.scrollHeight });
    lastPlace.current = placeOf(box);
  }
  function onScroll() {
    const box = scroller.current;
    if (!box) return;
    const now = placeOf(box);
    following.current = stillFollows(following.current, now, lastPlace.current, byReader());
    lastPlace.current = now;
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
          {turns.map((turn, i) => {
            const last = i === turns.length - 1;
            /** Only what the last answer left open can still be picked up. */
            const open = last && !busy;
            return (
              <ChatTurn
                key={i}
                board={board}
                chat={openId}
                turn={turn}
                live={last && busy}
                last={last}
                // This comes from a button, or by itself. Nobody typed it.
                unasked={turn.question === MAKE_IT}
                // Said once, until the subject changes.
                about={turn.about === aboutBefore(turns, i) ? undefined : turn.about}
              >
                {turn.place && (turn.flow || open) && <ShowFlow turn={turn} onShow={() => onShow(turn)} />}
                {openId &&
                  doneAfter(turns, i, changes).map((one) => (
                    <DoneCard
                      key={one.copy ?? ""}
                      project={board}
                      id={openId}
                      work={one}
                      last={last}
                      store={store}
                    />
                  ))}
                {turn.asksToRun && open && <AllowRunning project={board} store={store} />}
                {openId && turn.next && open && (
                  <NextStep
                    next={turn.next}
                    onReply={(reply) => store.ask(reply)}
                    onNotNow={() => store.notNow(openId)}
                  />
                )}
                {/* Old news as soon as something else is asked. */}
                {turn.unchanged && last && <p className="text-muted-foreground">Nothing was changed.</p>}
              </ChatTurn>
            );
          })}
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
