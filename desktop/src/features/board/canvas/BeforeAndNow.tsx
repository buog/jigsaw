import { cn } from "cn";
import type { Part } from "@shared/board";
import type { Difference } from "@shared/explanation";
import { NewPartLabel } from "../../news/NewPartLabel";
import { VersionTag } from "../../news/VersionTag";
import { PartIcon } from "../PartIcon";

type Props = { part: Part; difference: Difference; onSelect(): void };

/**
 * Takes the place of the card of a part. Never smaller, so wires still reach it, and it grows down, so the name of the group above stays readable.
 * The room below a card is enough for two lines each.
 */
export const BeforeAndNow = ({ part, difference, onSelect }: Props) => (
  <button
    type="button"
    data-part={part.id}
    onClick={onSelect}
    className={cn(
      "absolute top-0 left-0 z-10 min-h-full w-full rounded-lg border bg-card px-3 py-1.5 text-left outline-none hover:border-foreground focus-visible:border-foreground",
      difference.isNew ? "border-good ring-3 ring-good/20" : "border-muted-foreground",
    )}
  >
    <span className="mb-0.5 flex items-center gap-2">
      <PartIcon part={part} className="size-4" />
      <span className="min-w-0 truncate text-[14px] leading-5 font-medium">{part.name}</span>
      {difference.isNew && <NewPartLabel className="ml-auto" />}
    </span>
    <span className="block space-y-1 text-[12px] leading-4">
      {difference.before && (
        <span className="block text-muted-foreground">
          <VersionTag className="mr-1.5" />
          {difference.before}
        </span>
      )}
      <span className="block">
        {!difference.isNew && <VersionTag now className="mr-1.5" />}
        {difference.now}
      </span>
    </span>
  </button>
);
