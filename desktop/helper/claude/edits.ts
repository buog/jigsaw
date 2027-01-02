import path from "node:path";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { parseDiff, type FileDiff } from "../../shared/diff";
import { nameIn } from "../storage/windows";

/** More of one edit is too much to follow along with. All of it is in the code of the finished change. */
export const MAX_EDIT_LINES = 300;

/** What Claude Code says it wrote. It says it only after the file really changed. */
const Written = z.object({
  filePath: z.string(),
  type: z.string().optional(),
  content: z.string().optional(),
  structuredPatch: z.array(
    z.object({
      oldStart: z.number(),
      oldLines: z.number(),
      newStart: z.number(),
      newLines: z.number(),
      lines: z.array(z.string()),
    }),
  ),
});

/** The lines that an edit changed, or null if this message is not about one. */
export function editIn(root: string, message: SDKMessage): FileDiff | null {
  if (message.type !== "user") return null;
  const { data } = Written.safeParse(message.tool_use_result);
  if (!data) return null;
  const file = nameIn(root, path.resolve(root, data.filePath));
  if (data.type === "create") return wholeFile(file, "added", data.content ?? "");
  const hunks = data.structuredPatch.flatMap(({ oldStart, oldLines, newStart, newLines, lines }) => [
    `@@ -${oldStart},${oldLines} +${newStart},${newLines} @@`,
    ...lines,
  ]);
  const [diff] = parseDiff(["diff --git ", "--- a/file", "+++ b/file", ...hunks].join("\n"));
  return diff ? cutShort({ ...diff, file }) : null;
}

/** A file that was made or deleted, with all its lines. */
export function wholeFile(file: string, state: "added" | "removed", text: string): FileDiff | null {
  // Not something to read, such as a picture.
  if (!text || text.includes("\0")) return null;
  const lines = text.replace(/\n$/, "").split("\n");
  return cutShort({
    file,
    state,
    added: state === "added" ? lines.length : 0,
    removed: state === "removed" ? lines.length : 0,
    lines: lines.map((line, i) => ({ kind: state, text: line, line: i + 1 })),
  });
}

function cutShort(diff: FileDiff): FileDiff {
  const more = diff.lines.length - MAX_EDIT_LINES;
  if (more <= 0) return diff;
  const text = more === 1 ? "1 more line" : `${more} more lines`;
  return { ...diff, lines: [...diff.lines.slice(0, MAX_EDIT_LINES), { kind: "gap", text, line: 0 }] };
}
