import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { expect, it } from "vitest";
import { editIn, MAX_EDIT_LINES, wholeFile } from "../helper/claude/edits";

const result = (tool_use_result: unknown) => ({ type: "user", tool_use_result }) as SDKMessage;
const hunk = (lines: string[], oldLines: number, newLines: number, start = 4) => ({
  ...{ oldStart: start, oldLines, newStart: start, newLines, lines },
});

it("reads the lines an edit changed, with where they are", () => {
  const structuredPatch = [
    hunk([" go();", "-every(5);", "+every(60);", "+log();"], 2, 3),
    hunk(["-old();"], 1, 0, 40),
  ];
  const edit = editIn("/copy", result({ filePath: "/copy/src/a.ts", structuredPatch }));
  expect(edit).toMatchObject({ file: "src/a.ts", state: "changed", added: 2, removed: 2 });
  expect(edit?.lines.map(({ kind }) => kind)).toEqual([
    "same",
    "removed",
    "added",
    "added",
    "gap",
    "removed",
  ]);
  expect(edit?.lines[2]).toEqual({ kind: "added", text: "every(60);", line: 5 });
});

it("shows all of a new file, and only the start of a very long one", () => {
  const made = (content: string) =>
    editIn("/copy", result({ type: "create", filePath: "/copy/b.ts", content, structuredPatch: [] }));
  expect(made("one\ntwo\n")).toMatchObject({ file: "b.ts", state: "added", added: 2, removed: 0 });
  const long = made("x\n".repeat(MAX_EDIT_LINES + 20));
  expect(long?.added).toBe(MAX_EDIT_LINES + 20);
  expect(long?.lines).toHaveLength(MAX_EDIT_LINES + 1);
  expect(long?.lines.at(-1)?.text).toBe("20 more lines");
});

it("shows nothing for an edit that failed, another tool or a picture", () => {
  expect(editIn("/copy", result("Error: String to replace not found in file."))).toBeNull();
  expect(editIn("/copy", result({ filenames: ["a.ts"], numFiles: 1 }))).toBeNull();
  expect(editIn("/copy", result({ filePath: "/copy/a.ts", structuredPatch: [] }))).toBeNull();
  expect(wholeFile("logo.png", "removed", "PNG\0\0")).toBeNull();
});
