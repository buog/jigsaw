import type { Board, Part } from "@shared/board";
import { Facts } from "@/components/Facts";
import { Section } from "@/components/Section";
import { partsIn } from "../model";
import { PartKindLabel } from "../PartIcon";
import { AllTablesRow } from "./AllTablesRow";
import { TableRow } from "./TableRow";

type Props = {
  board: Board;
  /** The database it is the map of. */
  database?: Part | null;
  onSelect(partId: string): void;
  onOpenAll(): void;
};

/** Explains a table map: what the database is for and what kind it is, and every table on it, in the same groups. */
export function MapDetails({ board, database, onSelect, onOpenAll }: Props) {
  const lists: { title: string; tables: Part[] }[] = board.groups.length
    ? board.groups.map((group) => ({ title: group.label, tables: partsIn(board, group.id) }))
    : [{ title: board.total ? "Main tables" : "Tables", tables: board.parts }];
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      <div className="space-y-2 empty:hidden">
        {database && <PartKindLabel part={database} />}
        {board.summary && <p className="select-text">{board.summary}</p>}
      </div>
      {board.facts && <Facts facts={board.facts} />}
      {board.total && (
        <div className="-mx-2">
          <AllTablesRow total={board.total} onClick={onOpenAll} />
        </div>
      )}
      {lists.map(({ title, tables }) => (
        <Section key={title} title={title}>
          <div className="-mx-2">
            {tables.map(({ id, name, columns }) => (
              <TableRow
                key={id}
                name={name}
                note={`${columns?.length} columns`}
                onClick={() => onSelect(id)}
              />
            ))}
          </div>
        </Section>
      ))}
    </div>
  );
}
