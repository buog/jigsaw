import { ArrowUp, CircleDot, LoaderCircle } from "lucide-react";
import { keysHere } from "@/lib/platform";
import type { GoingOn } from "./ask-bar";

type Props = {
  /** What was typed but not sent, or else a hint. */
  text: string;
  isDraft: boolean;
  goingOn: GoingOn | null;
  onAsk(): void;
  onOpen(id: string): void;
};

const BUTTON = "flex h-full items-center gap-2 outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Floats over the board while the chat is closed. It opens the chat, and says what goes on there. */
export const AskBar = ({ text, isDraft, goingOn, onAsk, onOpen }: Props) => (
  <div className="frosted pointer-events-auto mx-auto flex h-10 w-[460px] max-w-full items-center overflow-hidden rounded-full border shadow-md">
    <button
      type="button"
      title={`Ask (${keysHere("⌘K")})`}
      className={`${BUTTON} min-w-0 flex-1 rounded-l-full pr-3 pl-4 text-left hover:bg-foreground/5`}
      onClick={onAsk}
    >
      <span className={`min-w-0 flex-1 truncate ${isDraft ? "" : "text-muted-foreground"}`}>{text}</span>
      {!goingOn && <ArrowUp className="size-4 shrink-0 text-muted-foreground" />}
    </button>
    {goingOn && (
      <button
        type="button"
        title={goingOn.title}
        className={`${BUTTON} max-w-[55%] shrink-0 rounded-r-full border-l pr-4 pl-3 hover:bg-foreground/5`}
        onClick={() => onOpen(goingOn.id)}
      >
        {goingOn.busy ? (
          <LoaderCircle className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
        ) : (
          <CircleDot className="size-3.5 shrink-0 text-signal" />
        )}
        <span className="min-w-0 truncate">{goingOn.title}</span>
        <span className="shrink-0 text-muted-foreground">{goingOn.says}</span>
      </button>
    )}
  </div>
);
