import { useEffect, useState } from "react";
import { parseDiff, type FileDiff } from "@shared/diff";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { FileChange } from "./FileChange";

const SHOWN_FIRST = 6;

/** Every file a change touched, compared with the person's code before it. */
export function WorkFiles({ project, id, copy }: { project: string; id: string; copy?: string }) {
  const [files, setFiles] = useState<FileDiff[]>([]);
  const [all, setAll] = useState(false);
  useEffect(() => {
    call("workCode", { board: project, chat: id, copy }).then(
      (patch) => setFiles(parseDiff(patch)),
      // "See the code" says what is wrong.
      () => {},
    );
  }, [project, id, copy]);
  if (!files.length) return null;
  // One more is shown rather than hidden behind a button.
  const shown = all || files.length <= SHOWN_FIRST + 1 ? files : files.slice(0, SHOWN_FIRST);
  return (
    <>
      <ul aria-label="Changed files" className="space-y-1.5">
        {shown.map((diff) => (
          <FileChange key={diff.file} diff={diff} />
        ))}
      </ul>
      {shown.length < files.length && (
        <Button size="sm" variant="ghost" onClick={() => setAll(true)}>
          Show {files.length - shown.length} more files
        </Button>
      )}
    </>
  );
}
