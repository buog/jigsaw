import { ChevronRight } from "lucide-react";
import type { LiveTurn } from "./chat-store";
import { StepList } from "./StepList";

type Props = Pick<LiveTurn, "steps" | "checklist"> & {
  live: boolean;
  /** Whether nothing was said after it. */
  last: boolean;
};

/** The steps of a change while it is made, and afterwards one line that opens into all that Claude did. */
export function Steps({ steps = [], checklist, live, last }: Props) {
  if (live)
    return checklist ? (
      <div className="rounded-lg border px-3 py-2.5">
        <StepList {...checklist} live />
      </div>
    ) : null;
  if (!steps.length && !checklist) return null;
  const changed = steps.filter((step) => /^(Changed|Deleted) /.test(step)).length;
  const read = steps.filter((step) => step.startsWith("Read ")).length;
  const searched = steps.filter((step) => step.startsWith("Searched ")).length;
  /** Said as they are, such as "Ran npm test". */
  const others = steps.filter((step) => /^(Looked|Ran|Working) /.test(step));
  const count = (n: number) => (n === 1 ? "1 file" : `${n} files`);
  const broken = !!checklist && checklist.done < checklist.steps.length;
  const summary = [
    checklist &&
      (broken ? `${checklist.done} of ${checklist.steps.length}` : checklist.steps.length) + " steps done",
    read && `read ${count(read)}`,
    searched && `searched ${searched === 1 ? "once" : `${searched} times`}`,
    changed && `changed ${count(changed)}`,
    ...others.slice(0, 2).map((step) => step[0].toLowerCase() + step.slice(1)),
  ]
    .filter(Boolean)
    .join(", ");
  return (
    // Where it broke off is worth seeing at once, unless it went on after that.
    <details open={broken && last} className="group text-[12px] text-muted-foreground">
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
