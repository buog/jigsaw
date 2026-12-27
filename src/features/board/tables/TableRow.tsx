import { Table2 } from "lucide-react";
import { ListRow } from "@/components/ListRow";

type Props = { name: string; note?: string; onClick(): void };

/** A table by name, with a few words about it on the right. */
export const TableRow = ({ name, note, onClick }: Props) => (
  <ListRow title={name} onClick={onClick}>
    <Table2 aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    <span className="min-w-0 truncate">{name}</span>
    {note && <span className="ml-auto shrink-0 text-[12px] text-muted-foreground">{note}</span>}
  </ListRow>
);
