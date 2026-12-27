import { cn } from "cn";
import { KeyRound, Table2 } from "lucide-react";
import type { CSSProperties } from "react";
import type { Part } from "@shared/board";
import { LINE_HEIGHT, LIST_HEADER } from "../layout/grid";

type Props = { part: Part; style: CSSProperties; selected: boolean; faded: boolean; onSelect(): void };

/** A database table on the board: a card with its main columns, or its name alone. */
export const TableCard = ({ part, style, selected, faded, onSelect }: Props) => (
  <button
    type="button"
    aria-pressed={selected}
    data-part={part.id}
    onClick={(e) => e.detail < 2 && onSelect()}
    style={style}
    className={cn(
      "absolute rounded-lg border text-left outline-none focus-visible:border-foreground",
      part.lines?.length ? "bg-card hover:border-ring" : "border-transparent hover:bg-accent",
      selected && "border-foreground bg-card shadow-md",
    )}
  >
    <TableCardBody part={part} faded={faded} />
  </button>
);

/** The name of a table, then a line for each column with its type or the table it points at. */
export function TableCardBody({ part, faded }: { part: Part; faded?: boolean }) {
  if (!part.lines?.length)
    return (
      <span className={cn("flex items-center gap-2 px-3 text-[13px]", faded && "opacity-40")}>
        <Table2 aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">{part.name}</span>
      </span>
    );
  return (
    <span className={cn("absolute inset-0 block", faded && "opacity-40")}>
      <span className="flex items-center gap-2.5 px-3.5 pt-1" style={{ height: LIST_HEADER }}>
        <Table2 aria-hidden="true" className="size-[18px] shrink-0 text-muted-foreground" />
        <span className="truncate text-[15px] font-medium">{part.name}</span>
      </span>
      {part.lines.map(({ text, note, primary }) => (
        <span
          key={text}
          className={cn(
            "flex items-center gap-1.5 px-3.5 font-mono text-[12px]",
            !note && "text-muted-foreground",
          )}
          style={{ height: LINE_HEIGHT }}
        >
          <span className="max-w-7/10 shrink-0 truncate">{text}</span>
          {primary && <KeyRound aria-label="Primary key" className="size-3 shrink-0 text-muted-foreground" />}
          {note && <span className="min-w-0 flex-1 truncate text-right text-muted-foreground">{note}</span>}
        </span>
      ))}
    </span>
  );
}
