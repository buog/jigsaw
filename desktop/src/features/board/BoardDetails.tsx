import { useEffect } from "react";
import type { Board } from "@shared/board";
import { factsBeside } from "@shared/basics";
import type { OuterBoard } from "@shared/protocol";
import { Facts } from "@/components/Facts";
import { Section } from "@/components/Section";
import { ChangeList } from "../news/ChangeList";
import type { ProjectNews } from "../news/useNews";

type Props = {
  board: Board;
  /** The board this is the inside of a part of. */
  around?: OuterBoard;
  news?: ProjectNews;
  onHighlight(parts: string[]): void;
};

/** Explains the whole board: what it is for, and what it is built with. */
export function BoardDetails({ board, around, news, onHighlight }: Props) {
  const fresh = news?.fresh ?? [];
  const markTold = news?.markTold;
  // Being listed here is being told.
  useEffect(() => {
    if (fresh.length) markTold?.();
  }, [fresh.length, markTold]);
  const { title, facts } = factsBeside(board, around);
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      <p className="select-text">{board.summary}</p>
      <ChangeList title="New since last time" changes={fresh} onShow={onHighlight} />
      {facts.length > 0 && (
        <Section title={title}>
          <Facts facts={facts} />
        </Section>
      )}
      {!fresh.length && news && (
        <ChangeList title="Latest changes" changes={news.changes} onShow={onHighlight} />
      )}
    </div>
  );
}
