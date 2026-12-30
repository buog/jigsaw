import { cn } from "cn";
import type { Tone } from "@shared/board";
import type { Level } from "../story/timeline";

export type Filled = Pick<Level, "what" | "limit" | "most" | "tone"> & { full: number };

const FULL: Record<Tone, string> = { normal: "bg-signal", good: "bg-good", bad: "bg-bad" };

/** How full a part is: a box for everything in it, and a faint one for everything that still fits. */
export function LevelBoxes({ level, faded }: { level: Filled; faded?: boolean }) {
  const { what, limit, most, tone, full } = level;
  const room = Math.max(limit ?? 0, most, 1);
  return (
    <span className={cn("block", faded && "opacity-65")}>
      <span className="mt-0.5 flex h-[14px] items-center gap-1">
        {Array.from({ length: room }, (_, i) => (
          <span
            key={i}
            className={cn("size-[11px] shrink-0 rounded-[3.5px]", i < full ? FULL[tone] : "bg-foreground/12")}
          />
        ))}
      </span>
      <span className="mt-0.5 block truncate text-[12px] leading-4 text-muted-foreground first-letter:uppercase">
        {what}: {limit ? `${full} of ${limit}` : full}
      </span>
    </span>
  );
}
