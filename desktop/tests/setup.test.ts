import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import { bytesIn } from "../helper/claude/setup";

it("tells how much of Claude Code has arrived, without what an older download left", async () => {
  const folder = await mkdtemp(path.join(tmpdir(), "jigsaw-setup-"));
  try {
    expect(await bytesIn(path.join(folder, "missing"))).toBe(0);
    expect(await bytesIn(folder)).toBe(0);
    await writeFile(path.join(folder, "old"), "x".repeat(500));
    await utimes(path.join(folder, "old"), 1, 1);
    await writeFile(path.join(folder, "new"), "x".repeat(20));
    expect(await bytesIn(folder)).toBe(20);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
