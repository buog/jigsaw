import type { Board } from "@shared/board";
import { factsBeside } from "@shared/basics";
import type { OuterBoard } from "@shared/protocol";
import { Facts } from "@/components/Facts";
import { Section } from "@/components/Section";

type Props = {
  board: Board;
  /** The board this is the inside of a part of. */
  around?: OuterBoard;
};

/** Explains the whole board: what it is for, and what it is built with. */
export function BoardDetails({ board, around }: Props) {
  const { title, facts } = factsBeside(board, around);
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      <p className="select-text">{board.summary}</p>
      {facts.length > 0 && (
        <Section title={title}>
          <Facts facts={facts} />
        </Section>
      )}
    </div>
  );
}
