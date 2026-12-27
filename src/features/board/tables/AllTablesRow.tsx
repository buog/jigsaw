import { Database } from "lucide-react";
import { ListRow } from "@/components/ListRow";

/** Leads from the main tables of a database to every one it has. */
export const AllTablesRow = ({ total, onClick }: { total: number; onClick(): void }) => (
  <ListRow onClick={onClick}>
    <Database aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    <span className="font-medium">Show all {total} tables</span>
  </ListRow>
);
