import { ListRow } from "@/components/ListRow";
import { PagedSection } from "@/components/PagedSection";
import type { Connection } from "./model";
import { PartIcon } from "./PartIcon";

const CONNECTIONS_PER_PAGE = 4;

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
  return (
    <PagedSection title={title} items={items} pageSize={CONNECTIONS_PER_PAGE}>
      {(page) => (
        <div className="-mx-2">
          {page.map(({ wire, other }) => (
            <ListRow key={wire.id} title={wire.label} onClick={() => onSelect(other.id)}>
              <PartIcon kind={other.kind} />
              <span className="shrink-0">{other.name}</span>
              <span className="min-w-0 flex-1 truncate text-right text-[12px] text-muted-foreground">
                {wire.label}
              </span>
            </ListRow>
          ))}
        </div>
      )}
    </PagedSection>
  );
}
