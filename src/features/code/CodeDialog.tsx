import { Minimize2, SquareArrowOutUpRight } from "lucide-react";
import { useState } from "react";
import { errorMessage } from "@shared/errors";
import { IconButton } from "@/components/IconButton";
import { Modal } from "@/components/Modal";
import { call } from "@/lib/helper";
import { CodeView } from "./CodeView";

type Props = { board: string; file: string; line: number; text: string; onClose(): void };

/** A whole file in a large popup, with a way to open it in a real editor. */
export function CodeDialog({ board, file, line, text, onClose }: Props) {
  const [error, setError] = useState("");
  const cut = file.lastIndexOf("/") + 1;

  function openInEditor() {
    setError("");
    call("edit", { board, path: file, line }).catch((e) => setError(errorMessage(e)));
  }

  return (
    <Modal
      size="large"
      title={file.slice(cut)}
      detail={error ? <span className="text-destructive">{error}</span> : file.slice(0, cut)}
      actions={
        <>
          <IconButton icon={SquareArrowOutUpRight} label="Open in your editor" onClick={openInEditor} />
          <IconButton icon={Minimize2} label="Close" onClick={onClose} />
        </>
      }
      onClose={onClose}
    >
      <CodeView file={file} line={line} text={text} className="mt-3 min-h-0 flex-1 rounded-md text-[12px]" />
    </Modal>
  );
}
