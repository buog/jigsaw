import { cn } from "cn";
import { FileCode } from "lucide-react";
import type { FileDiff } from "@shared/diff";

type Props = { files: FileDiff[]; open: string; onOpen(file: string): void };

/** The files of a change, as buttons to go from one to the other. A single file is only a label. */
export const FileTabs = ({ files, open, onOpen }: Props) => (
  <div role="tablist" aria-label="Files" className="mt-3 flex shrink-0 flex-wrap gap-1.5">
    {files.map(({ file, added, removed }) => (
      <button
        key={file}
        type="button"
        role="tab"
        aria-selected={file === open}
        disabled={files.length === 1}
        title={file}
        onClick={() => onOpen(file)}
        className={cn(
          "flex items-center gap-2 rounded-md border px-2.5 py-1 font-mono text-[12px] leading-5 outline-none focus-visible:ring-2 focus-visible:ring-ring",
          file === open
            ? "border-ring bg-accent text-foreground"
            : "bg-muted/50 text-muted-foreground hover:border-ring hover:text-foreground",
          "disabled:border-transparent disabled:bg-transparent disabled:px-0",
        )}
      >
        <FileCode className="size-3.5 shrink-0 text-muted-foreground" />
        {file.split("/").pop()}
        {added > 0 && <span className="text-good">+{added}</span>}
        {removed > 0 && <span className="text-bad">-{removed}</span>}
      </button>
    ))}
  </div>
);
