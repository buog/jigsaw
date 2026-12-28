import { cn } from "cn";
import { Check } from "lucide-react";
import type { ReactNode } from "react";

type StepProps = { number: number; current: number; name: string; note: string; children?: ReactNode };

/** One step of a list. The current one says what to do, the ones around it are only a name. */
export function Step({ number, current, name, note, children }: StepProps) {
  const active = number === current;
  const done = number < current;
  return (
    <li
      aria-current={active ? "step" : undefined}
      className={cn(
        "flex gap-3 rounded-xl border p-4",
        active ? "bg-card shadow-sm" : "border-transparent py-2",
      )}
    >
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium text-muted-foreground",
          active && "border-primary bg-primary text-primary-foreground",
        )}
      >
        {done ? <Check aria-label="Done" className="size-3" /> : number}
      </span>
      <div className="min-w-0 flex-1">
        <div className={active ? "text-[15px] font-semibold" : "text-muted-foreground"}>{name}</div>
        {active && <p className="mt-0.5 text-[12px] text-muted-foreground">{note}</p>}
        {active && <div className="mt-3">{children}</div>}
      </div>
    </li>
  );
}
