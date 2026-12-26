import type { Board, Group } from "@shared/board";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import { groupsBeside, partsIn } from "./model";
import { PartIcon } from "./PartIcon";
import { FlowRows, type FlowRowsProps } from "./story/FlowRows";

type Props = {
  board: Board;
  group: Group;
  flows: FlowRowsProps;
  onSelect(partId: string): void;
  onSelectGroup(groupId: string): void;
};

/** Explains a group: what it is, the flows through it, its parts, and the groups it works with. One line each. */
export function GroupDetails({ board, group, flows, onSelect, onSelectGroup }: Props) {
  const parts = partsIn(board, group.id);
  const beside = groupsBeside(board, group.id);
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      <div className="space-y-1 select-text">
        {group.about && <p>{group.about}</p>}
        {group.note && <p className="text-[12px] text-muted-foreground">{group.note}</p>}
      </div>
      {flows.flows.length > 0 && (
        <Section title="Flows">
          <FlowRows {...flows} />
        </Section>
      )}
      <Section title={parts.length === 1 ? "1 part" : `${parts.length} parts`}>
        <div className="-mx-2">
          {parts.map((part) => (
            <ListRow key={part.id} title={part.short} onClick={() => onSelect(part.id)}>
              <PartIcon kind={part.kind} />
              <span className="truncate">{part.name}</span>
            </ListRow>
          ))}
        </div>
      </Section>
      {beside.length > 0 && (
        <Section title="Works with">
          <div className="-mx-2">
            {beside.map(({ group: other, parts: reached }) => (
              <ListRow key={other.id} onClick={() => onSelectGroup(other.id)}>
                <span className="shrink-0">{other.label}</span>
                <span className="min-w-0 flex-1 truncate text-right text-[12px] text-muted-foreground">
                  {reached.map((part) => part.name).join(", ")}
                </span>
              </ListRow>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
