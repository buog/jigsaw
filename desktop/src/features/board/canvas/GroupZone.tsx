import { cn } from "cn";
import type { Box } from "@/lib/geometry";
import { boxStyle } from "./box-style";

type Props = {
  label: string;
  box: Box;
  selected?: boolean;
  /** Without it, the name is only a label. */
  onSelect?(): void;
};

/** The area behind the parts of one group. Clicking its name explains it; the rest is empty space to drag. */
export const GroupZone = ({ label, box, selected, onSelect }: Props) => (
  <div
    className="absolute rounded-2xl bg-zone px-7 pt-3 text-[13px] whitespace-nowrap text-muted-foreground"
    style={boxStyle(box)}
  >
    {onSelect ? (
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        // Easier to hit than the text alone, without moving it.
        className={cn(
          "-mx-2 -my-1.5 rounded-md px-2 py-1.5 outline-none hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring",
          selected && "text-foreground",
        )}
      >
        {label}
      </button>
    ) : (
      label
    )}
  </div>
);
