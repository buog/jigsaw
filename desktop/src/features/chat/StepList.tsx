import { cn } from "cn";
import { CircleCheck, CircleDashed, LoaderCircle } from "lucide-react";
import type { Checklist } from "@shared/chat";

type Props = Checklist & {
  /** Whether Claude is at it now. */
  live?: boolean;
  /** What it does right now for the step it is at. */
  doing?: string;
};

/** The steps of a change: done, being done, or still to come. */
export const StepList = ({ steps, done, live, doing }: Props) => (
  <ol className="space-y-2 text-[13px]">
    {steps.map((step, i) => {
      const now = !!live && i === done;
      return (
        <li
          key={i}
          aria-current={now ? "step" : undefined}
          className={cn("flex gap-2", now ? "text-foreground" : "text-muted-foreground")}
        >
          <StepIcon done={i < done} now={now} />
          <div className="min-w-0">
            <p>{step}</p>
            {now && doing && <p className="truncate text-[12px] text-muted-foreground">{doing}</p>}
          </div>
        </li>
      );
    })}
  </ol>
);

function StepIcon({ done, now }: { done: boolean; now: boolean }) {
  const place = "mt-0.5 size-4 shrink-0";
  if (done)
    return <CircleCheck aria-label="Done" className={cn(place, "fill-muted-foreground text-background")} />;
  if (now) return <LoaderCircle aria-label="Now" className={cn(place, "animate-spin")} />;
  return <CircleDashed aria-label="Not done" className={place} />;
}
