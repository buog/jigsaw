import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "./IconButton";

type Props = {
  index: number;
  count: number;
  label: string;
  /** What it goes through. */
  unit?: "page" | "step";
  /** The left and right arrow keys do the same. */
  arrowKeys?: boolean;
  onChange(index: number): void;
};

/** Goes back and forth, one at a time. Shows nothing when there is only one. */
export function Pager({ index, count, label, unit = "page", arrowKeys, onChange }: Props) {
  if (count < 2) return null;
  return (
    <nav aria-label={`${label} ${unit}s`} className="flex items-center text-[11px] text-muted-foreground">
      <IconButton
        icon={ChevronLeft}
        label={`Previous ${unit}`}
        shortcut={arrowKeys ? "←" : undefined}
        disabled={index === 0}
        onClick={() => onChange(index - 1)}
      />
      <span aria-live="polite" className="min-w-7 text-center tabular-nums">
        {index + 1}/{count}
      </span>
      <IconButton
        icon={ChevronRight}
        label={`Next ${unit}`}
        shortcut={arrowKeys ? "→" : undefined}
        disabled={index === count - 1}
        onClick={() => onChange(index + 1)}
      />
    </nav>
  );
}
