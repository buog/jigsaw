import { Maximize2 } from "lucide-react";
import { useState } from "react";
import { ErrorText } from "@/components/ErrorText";
import { IconButton } from "@/components/IconButton";
import { CodeDialog } from "./CodeDialog";
import { CodeView } from "./CodeView";
import { useFile } from "./useFile";

type Props = { board: string; file: string; line: number };

/** Code shown in place, scrolled to one line. The whole file opens in a large popup. */
export function CodeSnippet({ board, file, line }: Props) {
  const { text, error } = useFile(board, file);
  const [large, setLarge] = useState(false);

  if (error) return <ErrorText>{error}</ErrorText>;
  if (text === null) return <div className="h-60 rounded-md bg-muted" />;
  return (
    <div className="group/code relative" title={`${file}:${line}`}>
      <CodeView file={file} line={line} text={text} className="max-h-60 rounded-md" />
      <IconButton
        icon={Maximize2}
        label="Show the whole file"
        onClick={() => setLarge(true)}
        className="absolute top-1.5 right-1.5 z-10 border bg-card text-muted-foreground opacity-0 group-hover/code:opacity-100 focus-visible:opacity-100"
      />
      {large && (
        <CodeDialog board={board} file={file} line={line} text={text} onClose={() => setLarge(false)} />
      )}
    </div>
  );
}
