import type { Board, Group } from "@shared/board";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { Connections } from "./Connections";
import { connectionsAcross, partsIn } from "./model";
import { PartIcon } from "./PartIcon";

type Props = { board: Board; group: Group; onSelect(partId: string): void };

/** Explains a group: what each part in it does, and what the group exchanges with the rest of the board. */
export function GroupDetails({ board, group, onSelect }: Props) {
  const parts = partsIn(board, group.id);
  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-4">
      {group.note && <p className="mb-2 text-muted-foreground select-text">{group.note}</p>}
      <Section title={parts.length === 1 ? "1 part" : `${parts.length} parts`}>
        <div className="-mx-2">
          {parts.map((part) => (
            <ListRow key={part.id} className="items-start" onClick={() => onSelect(part.id)}>
              <PartIcon kind={part.kind} className="mt-0.5" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{part.name}</span>
                <span className="block text-[12px] leading-[18px] text-muted-foreground">{part.what}</span>
              </span>
            </ListRow>
          ))}
        </div>
      </Section>
      <Connections items={connectionsAcross(board, group.id)} onSelect={onSelect} />
    </div>
  );
}
