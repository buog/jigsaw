import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { PuzzlePieces } from "../drawing/PuzzlePieces";
import { tookSoFar, whileDoing, wroteSoFar } from "./doing";

type Props = { doing: string; steps?: string[]; startedAt: number; tokens?: number };

/** Shows that Claude is at work: with what, for how long, and how much it wrote. It opens into what it did so far. */
export function LiveLine({ doing, steps = [], startedAt, tokens }: Props) {
  // A screen reader need not hear the numbers.
  const label = (
    <>
      <PuzzlePieces className="size-4 shrink-0" />
      <span className="animate-shimmer truncate">{whileDoing(doing)}</span>
      <span aria-hidden="true" className="flex shrink-0 gap-2 tabular-nums">
        <span>
          <Seconds since={startedAt} />
        </span>
        {!!tokens && <span>{wroteSoFar(tokens)}</span>}
      </span>
    </>
  );
  const line = "flex w-fit max-w-full items-center gap-2 text-[13px] text-muted-foreground";
  if (!steps.length) return <p className={line}>{label}</p>;
  return (
    <details className="group">
      <summary
        className={`${line} cursor-pointer list-none rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring`}
      >
        {label}
        <ChevronRight className="size-3.5 shrink-0 transition-transform group-open:rotate-90" />
      </summary>
      <ul className="mt-1 space-y-0.5 pl-6 text-[12px] text-muted-foreground">
        {steps.map((step) => (
          <li key={step} className="truncate">
            {step}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Counts by itself, so that the rest is not drawn again each second. */
function Seconds({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return tookSoFar(since, now);
}
