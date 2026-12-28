import type { ReactNode } from "react";
import type { Job } from "@shared/board";
import { Button } from "@/components/ui/button";
import { DrawingProgress } from "./DrawingProgress";

type Props = { boardId: string; name: string; job: Job; onStop(): void };

/** Fills the window when there is no board to show yet: a new project, or an inside that a redraw has removed. */
export function DrawingInProgress({ boardId, name, job, onStop }: Props) {
  return (
    <Centered>
      <p className="font-medium">Drawing {name}</p>
      <DrawingProgress
        boardId={boardId}
        stage={job.stage}
        filesRead={job.filesRead}
        startedAt={job.startedAt}
      />
      <Button size="sm" variant="ghost" onClick={onStop}>
        Stop
      </Button>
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

const Centered = ({ children }: { children: ReactNode }) => (
  <main className="flex h-full flex-col items-center justify-center text-center animate-in fade-in">
    <div className="w-[380px] max-w-[calc(100%-32px)] space-y-3">{children}</div>
  </main>
);
