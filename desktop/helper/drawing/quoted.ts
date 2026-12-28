import type { Board, Part } from "../../shared/board";
import type { Change } from "../../shared/changes";
import { quotedFiles } from "../../shared/quoted-files";
import type { Commit } from "../storage/commits";

/** What was merged last, with the parts that each change touched. */
export function changesOn(board: Board, commits: Commit[]): Change[] {
  const quoted = new Map<Part, Set<string>>(board.parts.map((part) => [part, quotedFiles(part)]));
  return commits.map(({ sha, before, title, pr, at, files }) => ({
    sha,
    before,
    title,
    pr,
    at,
    parts: board.parts.filter((part) => files.some((f) => quoted.get(part)!.has(f))).map(({ id }) => id),
  }));
}
