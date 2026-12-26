import { cn } from "cn";
import { useState } from "react";
import type { Row } from "@shared/board";
import { CodeSnippet } from "../code/CodeSnippet";

/** One thing a part contains. Click it for the full explanation and its code. */
export function ContentRow({ boardId, row }: { boardId: string; row: Row }) {
  const [open, setOpen] = useState(false);
  const detail = row.value ?? (row.slots ? `${row.slots} at a time` : undefined);
  const wrap = open ? "[overflow-wrap:anywhere]" : "truncate";
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        disabled={!row.what && !row.proof}
        onClick={() => setOpen(!open)}
        className="block w-full px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset enabled:hover:bg-accent"
      >
        <span className="flex items-baseline justify-between gap-2">
          <span className={cn("min-w-0 flex-1 font-mono text-[12px]", wrap)}>{row.label}</span>
          {detail && <span className="shrink-0 text-[11px] text-muted-foreground">{detail}</span>}
        </span>
        {row.what && (
          <span className={cn("block text-[12px] leading-[18px] text-muted-foreground", wrap)}>
            {row.what}
          </span>
        )}
      </button>
      {open && row.proof && (
        <div className="px-3 pb-2">
          <CodeSnippet board={boardId} file={row.proof.file} line={row.proof.line} />
        </div>
      )}
    </li>
  );
}
