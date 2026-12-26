import { useState } from "react";
import { CodeDialog } from "./CodeDialog";
import { useFile } from "./useFile";

type Props = { board: string; file: string; line: number };

/** A mention of a line of code inside a sentence. Opens the file in a large popup. */
export function CodeRef({ board, file, line }: Props) {
  const [open, setOpen] = useState(false);
  const { text, error } = useFile(board, file, open);
  return (
    <>
      <button
        type="button"
        title={`${file}:${line}`}
        onClick={() => setOpen(true)}
        className="inline-block max-w-full truncate rounded bg-muted px-1.5 align-bottom font-mono text-[11px] leading-5 text-muted-foreground hover:text-foreground"
      >
        {file.split("/").pop()}:{line}
      </button>
      {error && <span className="text-destructive"> {error}</span>}
      {open && text !== null && (
        <CodeDialog board={board} file={file} line={line} text={text} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
