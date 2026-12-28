import type { Part } from "@shared/board";
import type { FileDiff } from "@shared/diff";
import { quotedFiles } from "@shared/quoted-files";

/** The changed files that a part is about. The one that proves what is different comes first. */
export function filesOf(part: Part, files: FileDiff[], proof?: string): FileDiff[] {
  const quoted = quotedFiles(part);
  return files
    .filter(({ file }) => quoted.has(file) || file === proof)
    .toSorted((a, b) => Number(b.file === proof) - Number(a.file === proof));
}
