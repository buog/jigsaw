import { ChevronRight } from "lucide-react";
import type { Board } from "@shared/board";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { partsIn } from "./model";
import { PartList } from "./PartList";

type Props = {
  board: Board;
  onSelect(partId: string): void;
  onSelectGroup(groupId: string): void;
  onAsk(question: string): void;
};

/** Explains the whole board: what it is for, every group with its parts, and questions to start with. */
export function BoardDetails({ board, onSelect, onSelectGroup, onAsk }: Props) {
  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-4">
      <p className="text-muted-foreground select-text">{board.summary}</p>
      {board.groups.map((group) => (
        <section key={group.id}>
          <div className="-mx-2">
            <ListRow aria-label={`About ${group.label}`} onClick={() => onSelectGroup(group.id)}>
              <h3 className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground">{group.label}</h3>
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
            </ListRow>
          </div>
          <PartList parts={partsIn(board, group.id)} onSelect={onSelect} />
        </section>
      ))}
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
