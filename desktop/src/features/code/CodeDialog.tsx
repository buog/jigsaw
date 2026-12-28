import { Minimize2 } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/components/IconButton";
import { Modal } from "@/components/Modal";
import { CodeView } from "./CodeView";
import { EditorButton } from "./EditorButton";

type Props = { board: string; file: string; line: number; text: string; onClose(): void };

/** A whole file in a large popup, with a way to open it in a real editor. */
export function CodeDialog({ board, file, line, text, onClose }: Props) {
  const [problem, setProblem] = useState("");
  const cut = file.lastIndexOf("/") + 1;
  return (
    <Modal
      size="large"
      title={file.slice(cut)}
      detail={problem ? <span className="text-destructive">{problem}</span> : file.slice(0, cut)}
      actions={
        <>
          <EditorButton board={board} file={file} line={line} onProblem={setProblem} />
          <IconButton icon={Minimize2} label="Close" onClick={onClose} />
        </>
      }
      onClose={onClose}
    >
      <CodeView file={file} line={line} text={text} className="mt-3 min-h-0 flex-1 rounded-md text-[12px]" />
    </Modal>
  );
}
