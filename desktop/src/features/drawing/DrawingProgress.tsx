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
    <div className="space-y-3 text-muted-foreground">
      <p>
        <span role="status">
          {STAGES[stage]}
          {files}
        </span>
        <span className="tabular-nums"> · {elapsedSince(startedAt)}</span>
      </p>
      {isInside(boardId) && <p className="text-[12px]">Usually takes 1 to 3 minutes.</p>}
    </div>
  );
}
