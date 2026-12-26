import type { Board } from "@shared/board";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { partsIn } from "./model";

type Props = { board: Board; onSelectGroup(groupId: string): void; onAsk(question: string): void };

/** Explains the whole board: what it is for, what each group is, and questions to start with. */
export function BoardDetails({ board, onSelectGroup, onAsk }: Props) {
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      <p className="select-text">{board.summary}</p>
      <div className="-mx-2">
        {board.groups.map((group) => (
          <ListRow key={group.id} aria-label={`About ${group.label}`} onClick={() => onSelectGroup(group.id)}>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{group.label}</span>
              <span className="block text-[12px] leading-[18px] text-muted-foreground">
                {group.about ??
                  partsIn(board, group.id)
                    .map((part) => part.name)
                    .join(", ")}
              </span>
            </span>
          </ListRow>
        ))}
      </div>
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
