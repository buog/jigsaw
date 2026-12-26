import type { Stage } from "@shared/board";
import { isInside } from "@shared/board-id";
import { elapsedSince } from "./drawing";

const STAGES: Record<Stage, string> = {
  downloading: "Downloading the code",
  reading: "Reading the code",
  checking: "Checking the drawing against the code",
  fixing: "Fixing what did not match",
};

type Props = { boardId: string; stage: Stage; filesRead: number; startedAt: number };

/** Where a drawing has got to, in one plain line. */
export function DrawingProgress({ boardId, stage, filesRead, startedAt }: Props) {
  const files =
    stage === "reading" && filesRead > 0 && `, ${filesRead} ${filesRead === 1 ? "file" : "files"}`;
  return (
    <div className="mt-2 text-left text-muted-foreground">
      <div className="flex justify-between gap-3">
        <p role="status">
          {STAGES[stage]}
          {files}
        </p>
        <span className="tabular-nums">{elapsedSince(startedAt)}</span>
      </div>
      <div className="mt-3 h-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full w-1/3 animate-slide rounded-full bg-foreground motion-reduce:w-full motion-reduce:animate-none" />
      </div>
      {isInside(boardId) && <p className="mt-3 text-[12px]">Usually takes 1 to 3 minutes.</p>}
    </div>
  );
}
