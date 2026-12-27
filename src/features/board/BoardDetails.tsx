import type { Board } from "@shared/board";
import { factsBeside } from "@shared/basics";
import type { OuterBoard } from "@shared/protocol";
import { Facts } from "@/components/Facts";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { FlowRows, type FlowRowsProps } from "./story/FlowRows";

type Props = {
  board: Board;
  /** The board this is the inside of a part of. */
  around?: OuterBoard;
  flows: FlowRowsProps;
  onAsk(question: string): void;
};

/** Explains the whole board: what it is for, what it is built with, its flows, and questions to start with. */
export function BoardDetails({ board, around, flows, onAsk }: Props) {
  const { title, facts } = factsBeside(board, around);
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      <p className="select-text">{board.summary}</p>
      {facts.length > 0 && (
        <Section title={title}>
          <Facts facts={facts} />
        </Section>
      )}
      {flows.flows.length > 0 && (
        <Section title="Flows">
          <FlowRows {...flows} />
        </Section>
      )}
      {board.questions.length > 0 && (
        <Section title="Questions to ask">
          <div className="-mx-2">
            {board.questions.map((question) => (
              <ListRow key={question} onClick={() => onAsk(question)}>
                {question}
              </ListRow>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
