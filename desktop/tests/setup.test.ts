import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { arrivedIn, whyNot } from "../helper/claude/setup";

const SIZES = { whole: 200, packed: 100 };
let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "jigsaw-setup-"));
});
afterEach(() => rm(folder, { recursive: true, force: true }));

async function download(name: string, bytes: number, time: number) {
  await writeFile(path.join(folder, name), "x".repeat(bytes));
  await utimes(path.join(folder, name), time, time);
}

it("tells how much of Claude Code has arrived, without what an older download left", async () => {
  expect(await arrivedIn(path.join(folder, "missing"), SIZES)).toBe(0);
  await download("claude-1", 200, 1);
  await download("claude-2", 50, 2);
  expect(await arrivedIn(folder, SIZES)).toBe(0.25);
});

it("measures a packed download by its own size, also while it is unpacked", async () => {
  await download("claude-2.zst", 50, 1);
  expect(await arrivedIn(folder, SIZES)).toBe(0.5);
  await download("claude-2.zst", 100, 1);
  await download("claude-2", 20, 2);
  expect(await arrivedIn(folder, SIZES)).toBe(1);
});

it("does not guess when the size is not known", async () => {
  await download("claude-2", 50, 1);
  expect(await arrivedIn(folder, { whole: 0, packed: 0 })).toBeNull();
});

it("says why signing in failed, if Claude Code gave a reason", () => {
  expect(whyNot("A warning\nCouldn't log in: no connection\n")).toBe(
    "Sign-in did not finish. Claude Code says: Couldn't log in: no connection",
  );
  expect(whyNot("")).toBe("Sign-in did not finish. Try again.");
});
