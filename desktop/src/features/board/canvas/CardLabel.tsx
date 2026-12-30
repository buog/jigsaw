import { cn } from "cn";
import type { Part } from "@shared/board";
import { PartIcon } from "../PartIcon";
import { LevelBoxes, type Filled } from "./LevelBoxes";

type Props = { part: Part; faded?: boolean; level?: Filled };

/**
 * What every card shows: an icon, a name and what it does, or how full it is while a flow fills it.
 * Boards drawn by older versions have no `short`.
 */
export function CardLabel({ part, faded, level }: Props) {
  const dim = faded && "opacity-40";
  return (
    <>
      <PartIcon part={part} className={cn("size-[18px]", dim)} />
      <span className="min-w-0">
        <span className={cn("block truncate text-[15px] leading-5 font-medium", dim)}>{part.name}</span>
        {level ? (
          // Fades less than the rest, so that it is clear what is still in there while things happen elsewhere.
          <LevelBoxes level={level} faded={faded} />
        ) : (
          <span className={cn("line-clamp-2 text-[12px] leading-4 text-muted-foreground", dim)}>
            {part.short ?? part.tech}
          </span>
        )}
      </span>
    </>
  );
}
