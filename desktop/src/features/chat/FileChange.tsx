import { cn } from "cn";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import type { FileDiff } from "@shared/diff";
import { DiffView } from "../code/DiffView";

const SAYS = { added: "New", removed: "Deleted", changed: "" };

type Props = {
  diff: FileDiff;
  /** Whether its lines show until the person opens or closes it. */
  open?: boolean;
};

/** One changed file, which opens into the lines that are different. */
export function FileChange({ diff, open: openAtFirst = false }: Props) {
  const [chosen, setChosen] = useState<boolean | null>(null);
  const open = chosen ?? openAtFirst;
  const { file, state, added, removed, lines } = diff;
  const cut = file.lastIndexOf("/") + 1;
  return (
    <li className="overflow-hidden rounded-lg border">
      <button
        type="button"
        aria-expanded={open}
        title={file}
        onClick={() => setChosen(!open)}
        className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left font-mono text-[12px] leading-5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <ChevronRight className={cn("size-3.5 shrink-0 text-muted-foreground", open && "rotate-90")} />
        <span className="shrink-0">{file.slice(cut)}</span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">{file.slice(0, cut)}</span>
        {SAYS[state] && <span className="font-sans text-muted-foreground">{SAYS[state]}</span>}
        {added > 0 && <span className="text-good">+{added}</span>}
        {removed > 0 && <span className="text-bad">-{removed}</span>}
      </button>
      {/* Leaves room for its name in a low chat. At its end, scrolling goes on in the chat. */}
      {open && (
        <DiffView file={file} lines={lines} className="max-h-[min(18rem,60cqh)] overscroll-auto border-t" />
      )}
    </li>
  );
}
