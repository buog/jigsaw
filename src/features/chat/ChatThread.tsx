import { cn } from "cn";
import { ArrowDown } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { ErrorText } from "@/components/ErrorText";
import { IconButton } from "@/components/IconButton";
import { Answer } from "./Answer";
import type { LiveTurn } from "./useChats";

const NEAR_BOTTOM = 40;

type Props = { board: string; turns: LiveTurn[]; busy: boolean };

/**
 * Scrolls the way Claude and ChatGPT do. An earlier chat opens at its end. A new question goes to the top,
 * with room below for its answer, which then stays still while it is written.
 */
export function ChatThread({ board, turns, busy }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  /** How many turns were already there. Any after them were asked just now. */
  const [earlier] = useState(busy ? turns.length - 1 : turns.length);
  const [moreBelow, setMoreBelow] = useState(false);
  const count = turns.length;

  function measure() {
    const box = scroller.current;
    if (box) setMoreBelow(box.scrollHeight - box.scrollTop - box.clientHeight > NEAR_BOTTOM);
  }
  function toEnd(behavior: ScrollBehavior) {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior });
  }
  useLayoutEffect(() => {
    // The last turn is as tall as the view, so the end of the chat is where its question is at the top.
    toEnd(count > earlier + 1 ? "smooth" : "instant");
  }, [count, earlier]);
  useLayoutEffect(measure, [turns]);

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scroller}
        aria-live="polite"
        className="absolute inset-0 overflow-y-auto px-4"
        onScroll={measure}
      >
        {turns.map((turn, i) => (
          <ChatTurn key={i} board={board} turn={turn} fillsView={i >= earlier && i === count - 1} />
        ))}
      </div>
      {moreBelow && (
        <div className="absolute inset-x-0 bottom-1 flex justify-center">
          <IconButton
            icon={ArrowDown}
            label="Go to the end"
            variant="default"
            className="rounded-full"
            onClick={() => toEnd("smooth")}
          />
        </div>
      )}
    </div>
  );
}

type TurnProps = { board: string; turn: LiveTurn; fillsView: boolean };

function ChatTurn({ board, turn, fillsView }: TurnProps) {
  return (
    <section className={cn("space-y-2 pb-5", fillsView && "min-h-full")}>
      <p className="ml-auto w-fit max-w-[85%] rounded-lg bg-secondary px-3 py-1.5 select-text">
        {turn.about && <span className="text-muted-foreground">{turn.about}: </span>}
        {turn.question}
      </p>
      <Answer board={board} text={turn.answer} />
      {turn.activity && (
        <p className="animate-pulse truncate text-[12px] text-muted-foreground">{turn.activity}</p>
      )}
      {turn.error && <ErrorText>{turn.error}</ErrorText>}
    </section>
  );
}
