import type { ReactNode } from "react";
import type { Job } from "@shared/board";
import { Button } from "@/components/ui/button";
import { DrawingProgress } from "./DrawingProgress";
import { PuzzlePieces } from "./PuzzlePieces";

type Props = { boardId: string; name: string; job: Job };

/** Fills the window when there is no board to show yet: a new project, or an inside that a redraw has removed. */
export function DrawingInProgress({ boardId, name, job }: Props) {
  return (
    <Centered>
      <div className="flex justify-center pb-14">
        <PuzzlePieces />
      </div>
      <p className="font-medium">Drawing {name}</p>
      <DrawingProgress
        boardId={boardId}
        stage={job.stage}
        filesRead={job.filesRead}
        startedAt={job.startedAt}
      />
    </Centered>
  );
}

export function DrawingFailed({ name, reason, onRetry }: { name: string; reason: string; onRetry(): void }) {
  return (
    <Centered>
      <p className="font-medium">Could not draw {name}</p>
      <p role="alert" className="text-muted-foreground">
        {reason}
      </p>
      <Button size="sm" onClick={onRetry}>
        Try again
      </Button>
    </Centered>
  );
}

/** Asks first, since drawing uses the person's Claude usage. */
export function BoardDamaged({ name, onDraw }: { name: string; onDraw(): void }) {
  return (
    <Centered>
      <p className="font-medium">Could not open {name}</p>
      <p role="alert" className="text-muted-foreground">
        The saved board is damaged. Claude can draw it again, which uses your Claude usage.
      </p>
      <Button size="sm" onClick={onDraw}>
        Draw again
      </Button>
    </Centered>
  );
}

const Centered = ({ children }: { children: ReactNode }) => (
  <main className="flex h-full flex-col items-center justify-center text-center animate-in fade-in">
    <div className="w-[380px] max-w-[calc(100%-32px)] space-y-3">{children}</div>
  </main>
);
