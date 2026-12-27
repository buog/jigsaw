import { useEffect, useState } from "react";
import type { Part } from "@shared/board";
import type { PartTables } from "@shared/tables";
import { call } from "@/lib/helper";

const NONE: PartTables = { tables: [], rows: [], facts: [] };
/** A queue is often a table too. */
const KINDS_WITH_TABLES: Part["kind"][] = ["store", "queue"];

/** The tables a store or queue holds. Null while they are being read, empty if the code defines none. */
export function useTables(board: string, part: Part): PartTables | null {
  const mayHaveTables = KINDS_WITH_TABLES.includes(part.kind) && part.rows.length > 0;
  const [tables, setTables] = useState<PartTables | null>(null);

  useEffect(() => {
    if (!mayHaveTables) return;
    let current = true;
    call("tables", { board, part: part.id }).then(
      (found) => current && setTables(found ?? NONE),
      // Without tables, the list of what is in it is still worth showing.
      () => current && setTables(NONE),
    );
    return () => {
      current = false;
    };
  }, [board, part, mayHaveTables]);

  return mayHaveTables ? tables : NONE;
}
