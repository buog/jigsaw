import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Chat, Work } from "@shared/chat";
import type { AskEvent } from "@shared/protocol";
import { commitNote, tickedAtFirst } from "../src/features/chat/commit-note";

let data: string;
let root: string;
let board: string;
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "jigsaw-"));
  vi.stubEnv("BOARD_DATA", data);
  vi.stubEnv("GIT_CONFIG_GLOBAL", path.join(data, "gitconfig"));
  vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
  await writeFile(
    path.join(data, "gitconfig"),
    "[user]\nname = Ada\nemail = ada@example.com\n[init]\ndefaultBranch = main\n",
  );
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const put = (file: string, content: string, dir = root) => writeFile(path.join(dir, file), content);
beforeEach(async () => {
  root = await mkdtemp(path.join(data, "folder-"));
  await mkdir(root, { recursive: true });
  await put("a.txt", "a\n");
  await put("b.txt", "b\n");
  git("init", "-q");
  git("add", "-A");
  git("commit", "-q", "-m", "First");
  board = await (await import("../helper/storage/folders")).addFolder(root);
});

/** What the tool says to Claude, and what it has the app do. */
async function offer(asked: { what: "change" | "folder"; files?: string[]; message?: string }, work?: Work) {
  const { commitTool } = await import("../helper/claude/ask");
  const events: AskEvent[] = [];
  const answer = await commitTool(root, work, (event) => void events.push(event)).handler(
    { files: undefined, message: undefined, ...asked },
    {},
  );
  return { says: JSON.stringify(answer.content), events };
}
const work = (copy: string): Work => ({
  ...{ state: "kept", copy, title: "A is loud", parts: [], differences: [], files: 1 },
  place: { id: board, names: [] },
});

it("offers to commit work that was not made in the chat", async () => {
  await put("b.txt", "mine\n");
  const { says, events } = await offer({ what: "change" });
  expect(events).toEqual([]);
  expect(says).toContain("b.txt");
  expect(says).toContain("'folder'");
  expect((await offer({ what: "folder", message: "B is mine" })).events).toEqual([
    { type: "commit", folder: { message: "B is mine", files: undefined } },
  ]);
  expect((await offer({ what: "folder" })).events).toEqual([]);
  const wrong = await offer({ what: "folder", files: ["a.txt"], message: "A" });
  expect(wrong.events).toEqual([]);
  expect(wrong.says).toContain("Already committed, or not there: a.txt");
});

it("still offers only the change of the chat, and says when nothing is left", async () => {
  await put("b.txt", "mine\n");
  expect((await offer({ what: "change" }, work("x"))).events).toEqual([{ type: "commit", copy: "x" }]);
  git("commit", "-qam", "Mine");
  expect((await offer({ what: "folder", message: "All" })).says).toContain("committed already");
});

it("marks the changes of the chat that went along, and not the others", async () => {
  const { makeCopy, patchOf, keepCopy } = await import("../helper/storage/copies");
  const { loadChat, saveChat } = await import("../helper/storage/chats");
  const { commitFolder } = await import("../helper/claude/settle");
  for (const [copy, file] of [
    ["one", "a.txt"],
    ["two", "b.txt"],
  ]) {
    const dir = await makeCopy(root, board, copy);
    await put(file, "LOUD\n", dir);
    await patchOf(dir);
    await keepCopy(root, dir);
  }
  const chat: Chat = {
    id: "chat",
    at: new Date().toISOString(),
    turns: [{ question: "Louder", answer: "" }],
    past: [work("one")],
    work: work("two"),
  };
  await saveChat(board, chat);
  const asked = { board, chat: "chat", message: "A is loud", files: ["a.txt"] };
  const { works, problem } = await commitFolder({ ...asked, push: true });
  expect(problem).toBe("This project has no place to push to yet.");
  expect(works).toMatchObject([
    { copy: "one", state: "committed", commit: git("rev-parse", "--short", "HEAD") },
  ]);
  expect(await loadChat(board, "chat")).toMatchObject({
    past: [{ state: "committed" }],
    work: { state: "kept" },
  });
  // Work that belongs to no change can be committed from any chat, also a new one.
  await put("c.txt", "new\n");
  expect(await commitFolder({ ...asked, chat: "new", files: ["c.txt"], push: false })).toEqual({ works: [] });
  expect(git("status", "--porcelain")).toBe("M b.txt");
});

it("ticks what was asked for, but no secrets", () => {
  const plan = {
    ...{ branch: "main", message: "", files: [".env", "a.ts", "b.ts"], mixed: [], secret: [".env"] },
    ...{ earlier: 0, skipsChecks: false },
  };
  expect(tickedAtFirst(plan)).toEqual(["a.ts", "b.ts"]);
  expect(tickedAtFirst(plan, [".env", "b.ts"])).toEqual(["b.ts"]);
  expect(commitNote(plan)).toBe(
    "Goes on main. What you do not tick stays as it is. Files that may hold a password or key are not ticked.",
  );
});
