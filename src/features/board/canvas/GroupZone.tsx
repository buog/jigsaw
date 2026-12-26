import { cn } from "cn";
import type { Box } from "@/lib/geometry";
import { boxStyle } from "./box-style";

const LOOK = "absolute rounded-2xl bg-zone px-7 pt-3 text-[13px] whitespace-nowrap text-muted-foreground";

type Props = {
  label: string;
  box: Box;
  /** What clicking does, for the tooltip. */
  hint?: string;
  selected?: boolean;
  onClick?(): void;
};

/** The area behind the parts of one group. */
export function GroupZone({ label, box, hint, selected, onClick }: Props) {
  if (!onClick)
    return (
      <div className={LOOK} style={boxStyle(box)}>
        {label}
      </div>
    );
  return (
    <button
      type="button"
      tabIndex={-1}
      title={hint}
      aria-pressed={selected}
      onClick={(e) => e.detail < 2 && onClick()}
      className={cn(
        LOOK,
        "flex items-start text-left transition-colors outline-none hover:text-foreground",
        selected && "text-foreground",
      )}
      style={boxStyle(box)}
    >
      {label}
    </button>
  );
}
