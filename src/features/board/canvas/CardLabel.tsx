import { cn } from "cn";
import type { Part } from "@shared/board";
import { PartIcon } from "../PartIcon";

/** What every card shows: an icon, a name and what it does. Boards drawn by older versions have no `short`. */
export function CardLabel({ part, faded }: { part: Part; faded?: boolean }) {
  const dim = faded && "opacity-40";
  return (
    <>
      <PartIcon kind={part.kind} className={cn("size-[18px]", dim)} />
      <span className={cn("min-w-0", dim)}>
        <span className="block truncate text-[15px] leading-5 font-medium">{part.name}</span>
        <span className="line-clamp-2 text-[12px] leading-4 text-muted-foreground">
          {part.short ?? part.tech}
        </span>
      </span>
    </>
  );
}
