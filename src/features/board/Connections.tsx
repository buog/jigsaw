import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";
import type { Connection } from "./model";
import { PartIcon } from "./PartIcon";

type Props = { items: Connection[]; onSelect(partId: string): void };

/** What something talks to, incoming first. */
export function Connections({ items, onSelect }: Props) {
  return (
    <>
      <OneWay title="Comes from" items={items.filter((c) => !c.outgoing)} onSelect={onSelect} />
      <OneWay title="Goes to" items={items.filter((c) => c.outgoing)} onSelect={onSelect} />
    </>
  );
}

/** The parts on the other end of some wires, with what travels between. */
function OneWay({ title, items, onSelect }: Props & { title: string }) {
  if (!items.length) return null;
  return (
    <Section title={title}>
      <div className="-mx-2">
        {items.map(({ wire, other }) => (
          <ListRow key={wire.id} title={wire.label} onClick={() => onSelect(other.id)}>
            <PartIcon kind={other.kind} />
            <span className="shrink-0">{other.name}</span>
            <span className="min-w-0 flex-1 truncate text-right text-[12px] text-muted-foreground">
              {wire.label}
            </span>
          </ListRow>
        ))}
      </div>
    </Section>
  );
}
