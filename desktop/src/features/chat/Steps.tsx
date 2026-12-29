import { ChevronRight } from "lucide-react";
import type { LiveTurn } from "./chat-store";
import { StepList } from "./StepList";

const SHOWN_LIVE = 3;

type Props = Pick<LiveTurn, "steps" | "doing" | "checklist"> & { live: boolean };

/** What Claude does while it works, and afterwards one line that opens into all of it. */
export function Steps({ steps = [], doing, checklist, live }: Props) {
  if (live && checklist)
    return (
      <div className="rounded-lg border px-3 py-2.5">
        <StepList {...checklist} live doing={doing} />
      </div>
    );
  if (doing) {
    const done = steps.filter((step) => step !== doing).slice(1 - SHOWN_LIVE);
    return (
      <ul className="space-y-0.5 text-[12px] text-muted-foreground">
        {done.map((step) => (
          <li key={step} className="truncate">
            {step}
          </li>
        ))}
        <li className="animate-pulse truncate text-foreground">{doing}</li>
      </ul>
    );
  }
  if (!steps.length && !checklist) return null;
  const changed = steps.filter((step) => step.startsWith("Changed ")).length;
  const read = steps.length - changed;
  const count = (n: number) => (n === 1 ? "1 file" : `${n} files`);
  const broken = !!checklist && checklist.done < checklist.steps.length;
  const summary = [
    checklist &&
      (broken ? `${checklist.done} of ${checklist.steps.length}` : checklist.steps.length) + " steps done",
    read && `read ${count(read)}`,
    changed && `changed ${count(changed)}`,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    // Where it broke off is worth seeing at once.
    <details open={broken} className="group text-[12px] text-muted-foreground">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronRight className="size-3 transition-transform group-open:rotate-90" />
        <span className="first-letter:uppercase">{summary}</span>
      </summary>
      {checklist && (
        <div className="my-2 pl-4">
          <StepList {...checklist} />
        </div>
      )}
      <ul className="mt-1 space-y-0.5 pl-4">
        {steps.map((step) => (
          <li key={step} className="truncate">
            {step}
          </li>
        ))}
      </ul>
    </details>
  );
}
