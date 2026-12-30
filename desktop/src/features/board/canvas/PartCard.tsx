import { cn } from "cn";
import { Search } from "lucide-react";
import type { CSSProperties } from "react";
import type { Part, Tone } from "@shared/board";
import type { Difference } from "@shared/explanation";
import { IconButton } from "@/components/IconButton";
import { SpinnerOrStop } from "@/components/SpinnerOrStop";
import type { StatusLine } from "../story/timeline";
import { BeforeAndNow } from "./BeforeAndNow";
import { CardLabel } from "./CardLabel";
import type { Filled } from "./LevelBoxes";

const TONES: Record<Tone, string> = { normal: "", good: "text-good", bad: "text-bad" };

type Props = {
  part: Part;
  /** Whether it has an inside to look at. */
  opens: boolean;
  style: CSSProperties;
  selected: boolean;
  /** Sending or receiving something right now. */
  active: boolean;
  faded: boolean;
  /** Whether that inside is ready. Otherwise looking at it has it drawn first. */
  drawnInside: boolean;
  drawingInside: boolean;
  /** Whether its code changed since the last visit. */
  changed: boolean;
  /** What the change being looked at did to it. */
  difference?: Difference;
  /** How full it is in the flow being told. */
  level?: Filled;
  status: StatusLine[];
  onSelect(): void;
  onOpen(): void;
  /** Stops the drawing of its inside. */
  onStop(): void;
};

/**
 * Nothing on the canvas may fade or slide with CSS. WebKit then redraws the text around it on a layer of its own,
 * slightly moved, and the whole board seems to jitter.
 */
export function PartCard({
  part,
  opens,
  style,
  selected,
  active,
  faded,
  drawnInside,
  drawingInside,
  changed,
  difference,
  level,
  status,
  onSelect,
  onOpen,
  onStop,
}: Props) {
  return (
    <div className="group/card absolute" style={style}>
      {difference ? (
        <BeforeAndNow part={part} difference={difference} onSelect={onSelect} />
      ) : (
        <button
          type="button"
          aria-pressed={selected}
          data-part={part.id}
          // The second click of a double click looks inside, so it must not undo the first.
          onClick={(e) => e.detail < 2 && onSelect()}
          className={cn(
            "flex size-full items-center gap-3 rounded-lg border bg-card px-3.5 text-left outline-none",
            "transition-[border-color,box-shadow] duration-200 hover:border-ring focus-visible:border-foreground",
            active && "border-muted-foreground",
            selected && "border-foreground shadow-md",
          )}
        >
          <CardLabel part={part} faded={faded} level={level} />
        </button>
      )}
      {changed && !difference && (
        <span className="pointer-events-none absolute -top-2 left-3 rounded-sm border bg-card px-1.5 text-[10px] leading-4 text-muted-foreground">
          Changed
        </span>
      )}
      {opens && (
        <IconButton
          icon={drawingInside ? SpinnerOrStop : Search}
          label={`${drawingInside ? "Stop drawing" : drawnInside ? "Look inside" : "Draw the inside of"} ${part.name}`}
          // The second click of a double click must not stop what the first one started.
          onClick={(e) => (!drawingInside ? onOpen() : e.detail < 2 && onStop())}
          className={cn(
            "group/stop absolute top-1.5 right-1.5 text-muted-foreground opacity-0 transition-none group-hover/card:opacity-100 focus-visible:opacity-100",
            (selected || drawingInside) && "opacity-100",
          )}
        />
      )}
      {status.length > 0 && <StatusNote lines={status} />}
    </div>
  );
}

function StatusNote({ lines }: { lines: StatusLine[] }) {
  return (
    <div className="absolute top-full left-3.5 z-10 -mt-1.5 max-w-full rounded-md border bg-card px-2 py-0.5 text-[12px] font-medium leading-[18px] shadow-sm">
      {lines.map((line) => (
        <div key={line.text} className={cn("truncate", TONES[line.tone])}>
          {line.text}
        </div>
      ))}
    </div>
  );
}
