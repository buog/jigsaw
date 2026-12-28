import { cn } from "cn";

/** Marks a part that a change brought to the board. */
export const NewPartLabel = ({ className }: { className?: string }) => (
  <span className={cn("shrink-0 rounded-sm bg-good/15 px-1.5 text-[10px] leading-4 text-good", className)}>
    New part
  </span>
);
