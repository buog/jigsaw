import type { FileDiff } from "@shared/diff";
import { FileChange } from "./FileChange";

/** What Claude changes while it works. The last edit is open, so it can be followed without a click. */
export const Edits = ({ edits }: { edits: FileDiff[] }) => (
  <ul aria-label="Edits" className="space-y-1.5">
    {edits.map((edit, i) => (
      <FileChange key={i} diff={edit} open={i === edits.length - 1} />
    ))}
  </ul>
);
