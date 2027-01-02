import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { board } from "./fixtures";

const { draw, clone } = vi.hoisted(() => ({ draw: vi.fn(), clone: vi.fn() }));
vi.mock("../helper/drawing/draw", () => ({ draw }));
vi.mock("../helper/storage/repository", () => ({ clone }));

const id = "acme--shop";
let data: string;
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "jigsaw-"));
  vi.stubEnv("BOARD_DATA", data);
  await mkdir(path.join(data, "repos", id), { recursive: true });
  await writeFile(path.join(data, "repos", id, "main.ts"), "old");
  clone.mockImplementation(async (_repo: string, dir: string) => {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "main.ts"), "new");
    return "def";
  });
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

it("replaces the code only once there is a new board to go with it", async () => {
  const { getJob, startJob } = await import("../helper/drawing/jobs");
  const { loadBoard, saveBoard } = await import("../helper/storage/boards");
  const code = () => readFile(path.join(data, "repos", id, "main.ts"), "utf8");
  const leftover = path.join(data, "repos", `${id}~new`);
  await saveBoard(id, board);
  await saveBoard(`${id}~api`, board);

  draw.mockRejectedValueOnce(new Error("Claude stopped early."));
  startJob(id);
  await vi.waitFor(() => expect(getJob(id)?.state).toBe("failed"));
  expect(await code()).toBe("old");
  expect(await loadBoard(id)).toEqual(board);
  expect(await loadBoard(`${id}~api`)).toEqual({ ...board, name: "api" });
  expect(existsSync(leftover)).toBe(false);

  const redrawn = { ...board, sha: "def" };
  draw.mockResolvedValueOnce(redrawn);
  startJob(id);
  await vi.waitFor(() => expect(getJob(id)).toBeUndefined());
  expect(await code()).toBe("new");
  expect(await loadBoard(id)).toEqual({ ...redrawn, changes: [] });
  expect(await loadBoard(`${id}~api`)).toBeNull();
  expect(existsSync(leftover)).toBe(false);
});
