import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readJson, writeJson } from "../helper/storage/json-file";

let dir: string;
beforeAll(async () => void (dir = await mkdtemp(path.join(tmpdir(), "jigsaw-json-"))));
afterAll(() => rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

describe("saved files", () => {
  it("makes the folder, and leaves nothing but the file", async () => {
    const file = path.join(dir, "new", "one.json");
    await writeJson(file, { a: 1 });
    expect(await readJson(file)).toEqual({ a: 1 });
    expect(await readdir(path.dirname(file))).toEqual(["one.json"]);
  });

  it("keeps one of two that are saved at the same time, whole", async () => {
    const file = path.join(dir, "both.json");
    const texts = ["a".repeat(200_000), "b"];
    await Promise.all(texts.map((text) => writeJson(file, text)));
    expect(texts).toContain(await readJson(file));
  });

  it("gives nothing for a file that is gone or damaged", async () => {
    const file = path.join(dir, "half.json");
    await writeFile(file, '{"a":');
    expect(await readJson(file)).toBeNull();
    expect(await readJson(path.join(dir, "none.json"))).toBeNull();
  });
});
