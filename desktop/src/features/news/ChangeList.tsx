import type { Board } from "@shared/board";
import type { Change } from "@shared/changes";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { todayAndEarlier } from "@/lib/day";
import { ChangeLink } from "./ChangeLink";
import { ChangeDetails } from "./ChangeDetails";
import type { Comparison } from "./useComparison";

type Props = {
  changes: Change[];
  /** Whether it came since the person last looked. */
  isNew(change: Change): boolean;
  boardId: string;
  /** The page of the project on GitHub, if it has one. */
  site?: string;
  board: Board;
  comparison: Comparison;
  onCompare(change: string, parts: string[]): void;
  /** Closes the open change. */
  onClose(): void;
};

/** What was committed or merged, newest first. Each is a card, and one of them can be open. */
export const ChangeList = ({ changes, isNew, boardId, site, board, comparison, onCompare, onClose }: Props) =>
  changes.length > 0 && (
    <div className="space-y-4">
      {todayAndEarlier(changes).map(({ title, items }) => (
        <Section key={title} title={title}>
          <ul className="space-y-2">
            {items.map((change) => {
              const { sha, parts } = change;
              const open = comparison.change === sha;
              return (
                <li key={sha} className="rounded-lg border hover:border-ring">
                  {/* Two things to click, so neither can be inside the other. */}
                  <div className="flex items-center pr-2.5">
                    <ListRow
                      className="min-w-0 flex-1 rounded-lg px-3 py-2.5 hover:bg-transparent"
                      aria-expanded={open}
                      // What the author called it.
                      title={change.commits?.join("\n")}
                      onClick={() => (open ? onClose() : onCompare(sha, parts))}
                    >
                      {isNew(change) && (
                        <span
                          role="img"
                          aria-label="New"
                          title="New since last time"
                          className="size-1.5 shrink-0 rounded-full bg-primary"
                        />
                      )}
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
        </Section>
      ))}
    </div>
  );
