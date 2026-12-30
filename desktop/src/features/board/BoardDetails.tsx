import type { Board } from "@shared/board";
import { factsBeside } from "@shared/basics";
import type { OuterBoard } from "@shared/protocol";
import { Facts } from "@/components/Facts";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { findPart } from "./model";
import { PartKindLabel } from "./PartIcon";

type Props = {
  board: Board;
  /** The board this is the inside of a part of. */
  around?: OuterBoard;
  onSelectGroup(groupId: string): void;
};

/** Explains the whole board: what kind of thing it is the inside of, what it is for, what it is built with, and what its groups are about. */
export function BoardDetails({ board, around, onSelectGroup }: Props) {
  const { title, facts } = factsBeside(board, around);
  const part = around && findPart(around.board, around.part);
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      <div className="space-y-2">
        {part && <PartKindLabel part={part} />}
        <p className="select-text">{board.summary}</p>
      </div>
      {facts.length > 0 && (
        <Section title={title}>
          <Facts facts={facts} />
        </Section>
      )}
      {board.groups.some(({ what }) => what) && (
        <Section title="Groups">
          <div className="-mx-2">
            {board.groups.map(({ id, label, what }) => (
              <ListRow key={id} onClick={() => onSelectGroup(id)}>
                <span className="min-w-0">
                  {label}
                  <span className="block text-[12px] text-muted-foreground">{what}</span>
                </span>
              </ListRow>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
