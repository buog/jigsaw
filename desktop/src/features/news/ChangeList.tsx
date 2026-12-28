import type { Board } from "@shared/board";
import type { Change } from "@shared/changes";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { groupByDay } from "@/lib/day";
import { ChangeIcon } from "./ChangeIcon";
import { ChangeLink } from "./ChangeLink";
import { ChangeDetails } from "./ChangeDetails";
import type { Comparison } from "./useComparison";

type Props = {
  /** Left out when there is only one list. */
  title?: string;
  changes: Change[];
  boardId: string;
  /** The page of the project on GitHub, if it has one. */
  site?: string;
  board: Board;
  comparison: Comparison;
  onCompare(change: string, parts: string[]): void;
  /** Closes the open change. */
  onClose(): void;
};

/** What was committed or merged, day by day, newest first. Each is a card, and one of them can be open. */
export const ChangeList = ({ title, changes, boardId, site, board, comparison, onCompare, onClose }: Props) =>
  changes.length > 0 && (
    <Section title={title}>
      <div className="space-y-4">
        {groupByDay(changes).map(({ day, items }) => (
          <div key={day}>
            <h4 className="mb-1.5 text-[12px] font-medium">{day}</h4>
            <ul className="space-y-2">
              {items.map((change) => {
                const { sha, parts } = change;
                const open = comparison.change === sha;
                return (
                  <li key={sha} className="rounded-lg border bg-muted/50 hover:border-ring">
                    {/* Two things to click, so neither can be inside the other. */}
                    <div className="flex items-center pr-2.5">
                      <ListRow
                        className="min-w-0 flex-1 rounded-lg px-3 py-2.5 hover:bg-transparent"
                        aria-expanded={open}
                        // What the author called it.
                        title={change.commits?.join("\n")}
                        onClick={() => (open ? onClose() : onCompare(sha, parts))}
                      >
                        <ChangeIcon />
                        <span className="min-w-0 flex-1 wrap-break-word">{change.title}</span>
                      </ListRow>
                      <ChangeLink board={boardId} change={change} online={!!site && !change.local} />
                    </div>
                    {open && (
                      <div className="border-t px-1 pt-1">
                        <ChangeDetails board={board} touched={parts} comparison={comparison} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
