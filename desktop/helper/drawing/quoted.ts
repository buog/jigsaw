import type { Board, Part } from "../../shared/board";
import type { Change } from "../../shared/changes";
import type { Commit } from "../storage/commits";

/** Every file that something quotes as its proof. */
export function quotedFiles(from: unknown): Set<string> {
  const files = new Set<string>();
  JSON.stringify(from, (key, value) => {
    if (key === "file" && typeof value === "string") files.add(value);
    return value;
  });
  return files;
}

/** What was merged last, with the parts that each change touched. */
export function changesOn(board: Board, commits: Commit[]): Change[] {
  const quoted = new Map<Part, Set<string>>(board.parts.map((part) => [part, quotedFiles(part)]));
  return commits.map(({ sha, title, at, files }) => ({
    sha,
    title,
    at,
    parts: board.parts.filter((part) => files.some((f) => quoted.get(part)!.has(f))).map(({ id }) => id),
  }));
}
