import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { HookInput } from "@anthropic-ai/claude-agent-sdk";
import { keysHere } from "@/lib/platform";
import { cleanEnvironment, withKey } from "../helper/claude/access";
import { answerPrompt, changePrompt } from "../helper/claude/prompts";
import { onlyInside } from "../helper/claude/session";
import { editorArguments, editorLink } from "../helper/storage/editor";
import { readInside } from "../helper/storage/repository";
import { isDisguised, nameIn, ON_WINDOWS, usualPlaces } from "../helper/storage/windows";

let root: string;
beforeAll(async () => {
  root = await realpath(await mkdtemp(path.join(tmpdir(), "jigsaw-")));
  await mkdir(path.join(root, "app/.aws"), { recursive: true });
  await writeFile(path.join(root, "app/main.ts"), "start()\n");
  await writeFile(path.join(root, "app/.env"), "KEY=hidden\n");
  await writeFile(path.join(root, "app/.aws/config"), "hidden\n");
});
afterAll(() => rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

/** Whether Claude may use a tool this way. */
async function allows(tool_name: string, tool_input: object) {
  const input = { hook_event_name: "PreToolUse", tool_name, tool_input } as HookInput;
  const answer = await onlyInside(root, ["Read", "Glob", "Write"])(input, "1", {
    signal: new AbortController().signal,
  });
  return !("hookSpecificOutput" in answer);
}

it("keeps secrets unread, with the slashes of any computer", async () => {
  expect(await allows("Read", { file_path: path.join(root, "app", "main.ts") })).toBe(true);
  expect(await allows("Read", { file_path: path.join(root, "app", ".env") })).toBe(false);
  expect(await allows("Read", { file_path: path.join(root, "app", ".aws", "config") })).toBe(false);
  expect(await allows("Write", { file_path: path.join(root, "app", ".env") })).toBe(false);
  expect(await allows("Glob", { pattern: "..\\*" })).toBe(false);
  expect(nameIn(root, path.join(root, "app", "main.ts"))).toBe("app/main.ts");
});

it("knows names that Windows takes for another file", () => {
  for (const file of ["app/.env.", "app/.env ", ".env::$DATA", "C:\\shop\\.env:x", "a. \\b"])
    expect(isDisguised(file), file).toBe(true);
  for (const file of ["C:\\shop\\main.ts", "app/.env", "../x", "./a", "."])
    expect(isDisguised(file), file).toBe(false);
});
it.runIf(ON_WINDOWS)("does not open a secret by another name on Windows", async () => {
  expect(await readInside(root, "app\\main.ts")).toBe("start()\n");
  for (const name of [".env.", ".env ", ".env::$DATA", ".ENV"])
    expect(await allows("Read", { file_path: path.join(root, "app") + path.sep + name }), name).toBe(false);
});

it("starts an editor at a line, also one that was never opened before", () => {
  expect(editorArguments("vscode", "C:\\my shop\\b.ts", 3)).toEqual(["--goto", "C:\\my shop\\b.ts:3"]);
  expect(editorArguments("zed", "C:\\my shop\\b.ts", 3)).toEqual(["zed://file/C:/my%20shop/b.ts:3"]);
});

it("links to a file for an editor", () => {
  expect(editorLink("vscode", "/a/b c.ts", 3)).toBe("vscode://file/a/b%20c.ts:3");
  expect(editorLink("vscode", "C:\\shop\\b c#.ts", 3)).toBe("vscode://file/C:/shop/b%20c%23.ts:3");
});

it("looks for git and Claude where Windows puts them", () => {
  const places = usualPlaces({ ProgramFiles: "D:\\Programs", LOCALAPPDATA: "D:\\Local" }, "D:\\me");
  expect(places).toContain("D:\\me\\.local\\bin");
  expect(places).toContain("D:\\Programs\\Git\\cmd");
});

it("tells Claude Code where the bash of Windows is", () => {
  process.env.CLAUDE_CODE_GIT_BASH_PATH = "D:\\Git\\bin\\bash.exe";
  try {
    expect(cleanEnvironment()).toHaveProperty("CLAUDE_CODE_GIT_BASH_PATH");
    expect(withKey("key")).toHaveProperty("CLAUDE_CODE_GIT_BASH_PATH");
  } finally {
    delete process.env.CLAUDE_CODE_GIT_BASH_PATH;
  }
});

it("offers to run tests only where that is safe", () => {
  expect(answerPrompt(true, false, true)).toContain("ask_to_run_checks");
  expect(changePrompt(false, true)).toContain("ask_to_run_checks");
  expect(answerPrompt(true, false, false)).not.toContain("run_checks");
  expect(changePrompt(false, false)).not.toContain("run_checks");
});

it("writes keys the way each computer does", () => {
  expect(["⌘F", "⌘", "⌥", "⌘↩", "⌘[", "Esc"].map((keys) => keysHere(keys, false))).toEqual([
    ...["Ctrl+F", "Ctrl", "Alt", "Ctrl+Enter", "Ctrl+[", "Esc"],
  ]);
  expect(keysHere("⌘F", true)).toBe("⌘F");
});
