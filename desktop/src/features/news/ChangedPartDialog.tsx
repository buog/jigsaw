import { Minimize2 } from "lucide-react";
import { useState } from "react";
import type { Part } from "@shared/board";
import { findQuote, type FileDiff } from "@shared/diff";
import type { Difference } from "@shared/explanation";
import { IconButton } from "@/components/IconButton";
import { Modal } from "@/components/Modal";
import { PartIcon } from "../board/PartIcon";
import { DiffView } from "../code/DiffView";
import { EditorButton } from "../code/EditorButton";
import { DifferenceLines } from "./DifferenceLines";
import { FileTabs } from "./FileTabs";
import { NewPartLabel } from "./NewPartLabel";

type Props = {
  board: string;
  part: Part;
  /** Missing while it is being worked out, and for a part that works as before. */
  difference?: Difference;
  /** The files of the part that the change touched, the one with the proof first. */
  files: FileDiff[];
  onClose(): void;
};

/** What a change did to one part, in words and in code. */
export function ChangedPartDialog({ board, part, difference, files, onClose }: Props) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const diff = files.find(({ file }) => file === chosen) ?? files[0];
  const proof = diff && diff.file === difference?.proof.file ? findQuote(diff, difference.proof.quote) : null;
  const first = diff?.lines.find(({ kind }) => kind !== "same");
  const line = (proof ? diff.lines[proof.from] : first)?.line ?? 1;
  return (
    <Modal
      size="large"
      title={part.name}
      icon={<PartIcon part={part} />}
      detail={
        problem ? <span className="text-destructive">{problem}</span> : difference?.isNew && <NewPartLabel />
      }
      actions={
        <>
          {diff && <EditorButton board={board} file={diff.file} line={line} onProblem={setProblem} />}
          <IconButton icon={Minimize2} label="Close" onClick={onClose} />
        </>
      }
      onClose={onClose}
    >
      {difference && (
        <div className="mt-2">
          <DifferenceLines difference={difference} />
        </div>
      )}
      {diff ? (
        <>
          <FileTabs files={files} open={diff.file} onOpen={setChosen} />
          <DiffView
            key={diff.file}
            file={diff.file}
            lines={diff.lines}
            proof={proof}
            className="mt-2 min-h-0 flex-1 rounded-md"
          />
        </>
      ) : (
        <p className="mt-3 text-muted-foreground">There is no code to show for this part.</p>
      )}
    </Modal>
  );
}
