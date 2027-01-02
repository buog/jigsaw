import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { commitAt, history, notCommitted } from "../helper/storage/commits";

let root: string;
const git = (...args: string[]) =>
  execFileSync(
    "git",
    ["-c", "user.name=Ada", "-c", "user.email=a@b.c", "-c", "commit.gpgsign=false", ...args],
    {
      cwd: root,
    },
  ).toString();
const write = (file: string, text: string) => writeFile(path.join(root, file), text);
beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "jigsaw-"));
  git("init", "-q");
  await write("main.ts", "one()\n");
  git("add", "-A");
  git("commit", "-qm", "First");
  await write("README.md", "Hello\n");
  await write(".env", "SECRET=hunter2\n");
  git("add", "-Af");
  git("commit", "-qm", "Second\n\nWith a reason.");
});
afterAll(() => rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

it("lists commits with their whole message, also for one file", async () => {
  const all = await history(root, 5);
  expect(all.map(({ message, by }) => [message, by])).toEqual([
    ["Second\n\nWith a reason.", "Ada"],
    ["First", "Ada"],
  ]);
  expect(await history(root, 1)).toHaveLength(1);
  expect((await history(root, 5, "main.ts")).map(({ message }) => message)).toEqual(["First"]);
});
it("shows what a commit changed, also docs and the first one, but never a secret", async () => {
  const [second, first] = await history(root, 2);
  const changed = await commitAt(root, second.sha.slice(0, 7));
  expect(changed?.patch).toContain("+Hello");
  expect(changed?.patch).not.toContain("hunter2");
  expect((await commitAt(root, second.sha, "README.md"))?.patch).toContain("+Hello");
  expect((await commitAt(root, second.sha, "other"))?.patch).toBe("");
  expect((await commitAt(root, first.sha))?.patch).toContain("+one()");
  for (const wrong of ["HEAD", "--output=x", "ffffffff"]) expect(await commitAt(root, wrong)).toBeNull();
});
it("shows what is not committed", async () => {
  expect(await notCommitted(root)).toEqual({ files: [], patch: "", added: [] });
  await write("main.ts", "two()\n");
  await write("new.ts", "x\n");
  const found = await notCommitted(root);
  expect(found?.patch).toContain("+two()");
  expect(found).toMatchObject({ files: ["main.ts"], added: ["new.ts"] });
  expect((await notCommitted(root, "main.ts"))?.added).toEqual([]);
});
