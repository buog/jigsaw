import { useLayoutEffect, useRef } from "react";
import { ErrorText } from "@/components/ErrorText";
import { ListRow } from "@/components/ListRow";
import { Answer } from "./Answer";
import type { Turn } from "./useChat";

const NEAR_BOTTOM = 60;

type Props = { board: string; turns: Turn[]; suggestions: string[]; onAsk(question: string): void };

export function ChatThread({ board, turns, suggestions, onAsk }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  // Keep the newest words in view, unless the reader has scrolled up.
  useLayoutEffect(() => {
    if (scroller.current && following.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [turns]);

  return (
    <div
      ref={scroller}
      aria-live="polite"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-2"
      onScroll={({ currentTarget: t }) => {
        following.current = t.scrollHeight - t.scrollTop - t.clientHeight < NEAR_BOTTOM;
      }}
    >
      {turns.length === 0 && (
        <div className="-mx-2 mt-auto">
          {suggestions.map((question) => (
            <ListRow
              key={question}
              className="text-muted-foreground hover:text-foreground"
              onClick={() => onAsk(question)}
            >
              {question}
            </ListRow>
          ))}
        </div>
      )}
      {turns.map((turn, i) => (
        <ChatTurn key={i} board={board} turn={turn} />
      ))}
    </div>
  );
}

function ChatTurn({ board, turn }: { board: string; turn: Turn }) {
  return (
    <section className="mb-5 space-y-2">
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
