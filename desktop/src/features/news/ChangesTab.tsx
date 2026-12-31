import { useEffect } from "react";
import type { Board } from "@shared/board";
import type { Change } from "@shared/changes";
import { BranchRow } from "./BranchRow";
import { ChangeList } from "./ChangeList";
import { NoGit } from "./NoGit";
import type { Comparison } from "./useComparison";
import type { ProjectNews } from "./useNews";

type Props = {
  boardId: string;
  board: Board;
  /** Whether this is the inside of a part. */
  inside: boolean;
  news: ProjectNews;
  comparison: Comparison;
  onCompare(change: string, parts: string[]): void;
  onClose(): void;
};

/** What changed on the board on screen, newest first. Opening a change shows its before and after. */
export function ChangesTab({ boardId, board, inside, news, comparison, onCompare, onClose }: Props) {
  const { now, fresh, earlier, markTold } = news;
  // The rest has nothing to show here.
  const shown = (changes: Change[]) => changes.filter(({ parts }) => parts.length);
  // Being listed here is being told. The inside of a part lists only some.
  useEffect(() => {
    if (!inside && fresh.length) markTold();
  }, [inside, fresh.length, markTold]);
  return (
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-4">
      {news.noGit && <NoGit startGit={news.startGit} />}
      <BranchRow boardId={boardId} news={news} />
      <ChangeList
        fresh={shown(fresh)}
        earlier={shown(earlier)}
        boardId={boardId}
        site={now?.site}
        board={board}
        comparison={comparison}
        onCompare={onCompare}
        onClose={onClose}
      />
      {now && !shown([...fresh, ...earlier]).length && (
        <p className="text-muted-foreground">
          {!now.changes.length
            ? "Your next commit shows up here."
            : inside
              ? "None of the latest changes touched this part."
              : "No recent change touched a part of this board."}
        </p>
      )}
    </div>
  );
}
