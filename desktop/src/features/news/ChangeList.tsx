import { cn } from "cn";
import type { Board } from "@shared/board";
import type { Change } from "@shared/changes";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { agoOf, byPeriod, momentOf } from "@/lib/day";
import { useNow } from "@/lib/useNow";
import { ChangeLink } from "./ChangeLink";
import { ChangeDetails } from "./ChangeDetails";
import type { Comparison } from "./useComparison";

type Props = {
  /** Those that came since the person last looked. */
  fresh: Change[];
  earlier: Change[];
  boardId: string;
  /** The page of the project on GitHub, if it has one. */
  site?: string;
  board: Board;
  comparison: Comparison;
  onCompare(change: string, parts: string[]): void;
  /** Closes the open change. */
  onClose(): void;
};

/** What was committed or merged, newest first and by when it was, with what is new on top. One of them can be open. */
export function ChangeList(props: Props) {
  const { fresh, earlier, boardId, site, board, comparison, onCompare, onClose } = props;
  const now = useNow();
  const groups = [...(fresh.length ? [{ title: "New", items: fresh }] : []), ...byPeriod(earlier, now)];
  if (!groups.length) return null;
  return (
    <div className="space-y-4">
      {groups.map(({ title, items }) => (
        <Section key={title} title={title}>
          <ul className="-mx-2.5 space-y-0.5">
            {items.map((change) => {
              const { sha, parts } = change;
              const open = comparison.change === sha;
              return (
                <li key={sha} className={cn("rounded-lg hover:bg-foreground/5", open && "bg-foreground/5")}>
                  {/* Two things to click, so neither can be inside the other. */}
                  <div className="flex items-center pr-1.5">
                    <ListRow
                      className="min-w-0 flex-1 rounded-lg px-2.5 py-2 hover:bg-transparent"
                      aria-expanded={open}
                      // What the author called it.
                      title={change.commits?.join("\n")}
                      onClick={() => (open ? onClose() : onCompare(sha, parts))}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block wrap-break-word">{change.title}</span>
                        <time
                          className="text-[11px] text-muted-foreground"
                          dateTime={change.at}
                          title={momentOf(change.at)}
                        >
                          {agoOf(change.at, now)}
                        </time>
                      </span>
                    </ListRow>
                    <ChangeLink board={boardId} change={change} online={!!site && !change.local} />
                  </div>
                  {open && (
                    <div className="px-1">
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
}
