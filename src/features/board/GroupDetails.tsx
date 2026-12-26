import type { Board, Group } from "@shared/board";
import { Section } from "@/components/Section";
import { Connections } from "./Connections";
import { connectionsAcross, partsIn } from "./model";
import { PartList } from "./PartList";
import { FlowRows, type FlowRowsProps } from "./story/FlowRows";

type Props = { board: Board; group: Group; flows: FlowRowsProps; onSelect(partId: string): void };

/** Explains a group: the flows through it, what each part in it does, and what it exchanges with the rest. */
export function GroupDetails({ board, group, flows, onSelect }: Props) {
  const parts = partsIn(board, group.id);
  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-4">
      {group.note && <p className="mb-2 text-muted-foreground select-text">{group.note}</p>}
      {flows.flows.length > 0 && (
        <Section title="Flows">
          <FlowRows {...flows} />
        </Section>
      )}
      <Section title={parts.length === 1 ? "1 part" : `${parts.length} parts`}>
        <PartList parts={parts} onSelect={onSelect} />
      </Section>
      <Connections items={connectionsAcross(board, group.id)} onSelect={onSelect} />
    </div>
  );
}
