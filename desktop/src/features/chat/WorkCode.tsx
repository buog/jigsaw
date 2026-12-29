import { Minimize2 } from "lucide-react";
import { useEffect, useState } from "react";
import { parseDiff, type FileDiff } from "@shared/diff";
import { errorMessage } from "@shared/errors";
import { ErrorText } from "@/components/ErrorText";
import { IconButton } from "@/components/IconButton";
import { Modal } from "@/components/Modal";
import { call } from "@/lib/helper";
import { DiffView } from "../code/DiffView";
import { FileTabs } from "../news/FileTabs";

type Props = { project: string; id: string; title: string; onClose(): void };

/** Every line that a chat changed. */
export function WorkCode({ project, id, title, onClose }: Props) {
  const [files, setFiles] = useState<FileDiff[]>([]);
  const [chosen, setChosen] = useState("");
  const [problem, setProblem] = useState("");
  useEffect(() => {
    call("workCode", { board: project, chat: id }).then(
      (patch) => setFiles(parseDiff(patch)),
      (e: unknown) => setProblem(errorMessage(e)),
    );
  }, [project, id]);
  const diff = files.find(({ file }) => file === chosen) ?? files[0];
  return (
    <Modal
      size="large"
      title={title}
      actions={<IconButton icon={Minimize2} label="Close" onClick={onClose} />}
      onClose={onClose}
    >
      {problem && <ErrorText className="mt-3">{problem}</ErrorText>}
      {diff && (
        <>
          <FileTabs files={files} open={diff.file} onOpen={setChosen} />
          <DiffView
            key={diff.file}
            file={diff.file}
            lines={diff.lines}
            className="mt-2 min-h-0 flex-1 rounded-md"
          />
        </>
      )}
    </Modal>
  );
}
