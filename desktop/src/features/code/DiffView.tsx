import { cn } from "cn";
import { useLayoutEffect, useMemo, useRef } from "react";
import type { DiffLine } from "@shared/diff";
import { ColouredLine } from "./ColouredLine";
import { LINE_HEIGHT } from "./CodeView";
import { useColours } from "./useColours";

const LINES_ABOVE = 6;
const LOOKS: Record<DiffLine["kind"], { mark: string; row: string }> = {
  added: { mark: "+", row: "bg-good/15" },
  removed: { mark: "-", row: "bg-bad/15" },
  same: { mark: " ", row: "" },
  gap: { mark: " ", row: "border-t border-dashed" },
};

type Props = {
  file: string;
  lines: DiffLine[];
  /** The lines to start at, which are marked. */
  proof?: { from: number; to: number } | null;
  className?: string;
};

/** Code as a commit changed it: what went away in red, what came in green. */
export function DiffView({ file, lines, proof, className }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const text = useMemo(() => lines.map((line) => line.text).join("\n"), [lines]);
  const colours = useColours(file, text);
  const start = proof?.from ?? 0;
  useLayoutEffect(() => {
    scroller.current!.scrollTop = Math.max(0, start - LINES_ABOVE) * LINE_HEIGHT;
  }, [start, lines]);
  return (
    <div
      ref={scroller}
      tabIndex={0}
      aria-label={`What changed in ${file}`}
      style={{ lineHeight: `${LINE_HEIGHT}px` }}
      className={cn(
        "overflow-auto overscroll-contain bg-muted py-2 font-mono text-[12px] outline-none",
        className,
      )}
    >
      <div className="w-max min-w-full select-text">
        {lines.map((line, i) => (
          <div
            key={i}
            className={cn(
              "flex border-l-2 border-l-transparent pr-4",
              LOOKS[line.kind].row,
              proof && i >= proof.from && i <= proof.to && "border-l-foreground",
            )}
          >
            <span
              aria-hidden="true"
              className="w-11 shrink-0 pr-2 text-right text-muted-foreground/70 select-none"
            >
              {line.kind === "gap" ? "" : line.line}
            </span>
            <span aria-hidden="true" className="w-4 shrink-0 text-muted-foreground select-none">
              {LOOKS[line.kind].mark}
            </span>
            <pre className="font-[inherit]" style={{ minHeight: LINE_HEIGHT }}>
              {colours?.[i] ? <ColouredLine tokens={colours[i]} /> : line.text}
            </pre>
          </div>
        ))}
      </div>
    </div>
  );
}
