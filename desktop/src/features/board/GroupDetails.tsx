import type { Board, Group } from "@shared/board";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { partsIn } from "./model";
import { PartIcon } from "./PartIcon";

type Props = { board: Board; group: Group; onSelect(partId: string): void };

/** What a group is about, and the parts in it. */
export const GroupDetails = ({ board, group, onSelect }: Props) => (
  <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
    {group.what && <p className="select-text">{group.what}</p>}
    <Section title="Parts">
      <div className="-mx-2">
        {partsIn(board, group.id).map((part) => (
          <ListRow key={part.id} className="items-start" onClick={() => onSelect(part.id)}>
            <span className="flex h-5 items-center">
              <PartIcon part={part} />
            </span>
            <span className="min-w-0">
              {part.name}
              <span className="block text-[12px] text-muted-foreground">{part.short}</span>
            </span>
          </ListRow>
        ))}
      </div>
    </Section>
  </div>
);
