import { ArrowDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Turn } from "@shared/chat";
import { ErrorText } from "@/components/ErrorText";
import { IconButton } from "@/components/IconButton";
import { Answer } from "./Answer";
import { ShowFlow } from "./ShowFlow";
import type { LiveTurn } from "./useChats";

const NEAR_END = 40;

type Props = { board: string; turns: LiveTurn[]; busy: boolean; onShow(turn: Turn): void };

/**
 * The newest text is always right above the box you type in, and older text moves up.
 * Scrolling up stops that, until you are back at the end or ask something.
 */
export function ChatThread({ board, turns, busy, onShow }: Props) {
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
  useLayoutEffect(toEnd, [turns.length]);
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
            <ChatTurn key={i} board={board} turn={turn}>
              {turn.place && (turn.flow || (!busy && i === turns.length - 1)) && (
                <ShowFlow turn={turn} onShow={() => onShow(turn)} />
              )}
            </ChatTurn>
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

type TurnProps = { board: string; turn: LiveTurn; children?: ReactNode };

function ChatTurn({ board, turn, children }: TurnProps) {
  return (
    <section className="space-y-2">
      <p className="ml-auto w-fit max-w-[85%] rounded-lg bg-secondary px-3 py-1.5 select-text">
        {turn.about && <span className="text-muted-foreground">{turn.about}: </span>}
        {turn.question}
      </p>
      <Answer board={board} text={turn.answer} />
      {turn.activity && (
        <p className="animate-pulse truncate text-[12px] text-muted-foreground">{turn.activity}</p>
      )}
      {children}
      {turn.error && <ErrorText>{turn.error}</ErrorText>}
    </section>
  );
}
