import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { Board } from "../shared/board";
import { board as saved } from "./fixtures";

const { draw } = vi.hoisted(() => ({ draw: vi.fn() }));
vi.mock("../helper/drawing/draw", () => ({ draw }));
vi.mock("../helper/storage/repository", () => ({
  clone: vi.fn(async () => "abc"),
  readInside: async () => null,
}));

const id = "acme--shop";
const inside = (part: string) => `${id}~${part}`;
const board: Board = {
  ...saved,
  parts: saved.parts.map((p) => (p.id === "cache" ? { ...p, leaf: true } : p)),
};

type Drawing = { part?: string; finish(): void; fail(): void };
let started: Drawing[] = [];
const parts = () => started.map((drawing) => drawing.part);

let data: string;
let ahead: typeof import("../helper/drawing/ahead");
let jobs: typeof import("../helper/drawing/jobs");
let boards: typeof import("../helper/storage/boards");
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "repo-board-ahead-"));
  vi.stubEnv("BOARD_DATA", data);
});
beforeEach(async () => {
  vi.resetModules();
  ahead = await import("../helper/drawing/ahead");
  jobs = await import("../helper/drawing/jobs");
  boards = await import("../helper/storage/boards");
  await boards.deleteBoards(id);
  await boards.saveBoard(id, board);
  started = [];
  draw.mockImplementation(
    ({ inside: at, signal }: { inside?: { part: { id: string } }; signal: AbortSignal }) =>
      new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("Stopped")));
        started.push({
          part: at?.part.id,
          finish: () => resolve(board),
          fail: () => reject(new Error("Your plan is used up")),
        });
      }),
  );
});
afterEach(() => ahead.stopAhead());
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true });
});
const until = (check: () => void) => vi.waitFor(check);

it("draws every inside worth drawing, two at a time, starting with what the flows show most", async () => {
  await ahead.drawAhead(id);
  await until(() => expect(parts().toSorted()).toEqual(["api", "web"]));
  expect(jobs.drawingInside(id)).toEqual([]);
  // Not the buyer, who is a person, and not the cache, which is a leaf.
  for (let i = 0; i < 5; i++) {
    await until(() => expect(started.length).toBeGreaterThan(i));
    started[i].finish();
  }
  await until(() => expect(ahead.isDrawingAhead()).toBe(false));
  expect(parts().toSorted()).toEqual(["api", "db", "jobs", "mail", "web"]);
  expect(await boards.loadBoard(inside("mail"))).not.toBeNull();
});
it("hands a drawing over to the person who opens it, and leaves them their own three", async () => {
  await ahead.drawAhead(id);
  await until(() => expect(started).toHaveLength(2));
  jobs.startJob(inside("api"));
  expect(started).toHaveLength(2);
  expect(jobs.drawingInside(id)).toEqual(["api"]);
  jobs.startJob(inside("mail"));
  jobs.startJob(inside("db"));
  expect(() => jobs.startJob(inside("jobs"))).toThrow("Three boards");
});
it("gives way when the repository is drawn again", async () => {
  await ahead.drawAhead(id);
  await until(() => expect(started).toHaveLength(2));
  jobs.startJob(id);
  expect(jobs.drawnAhead()).toEqual([]);
  await until(() => expect(parts().at(-1)).toBeUndefined());
  expect(await boards.loadBoard(inside("api"))).toBeNull();
});
it("gives up after two failures in a row, and tells nobody", async () => {
  await ahead.drawAhead(id);
  await until(() => expect(started).toHaveLength(2));
  await until(() => {
    started.forEach((drawing) => drawing.fail());
    expect(ahead.isDrawingAhead()).toBe(false);
  });
  // Two more had begun by the time both failed. The fifth never does.
  expect(started.length).toBeLessThan(5);
  expect(jobs.getJob(inside("api"))).toBeUndefined();
});
it("stops a drawing, keeps nothing of it, and does not start it again by itself", async () => {
  jobs.startJob(inside("api"));
  await until(() => expect(started).toHaveLength(1));
  ahead.leaveAlone(inside("api"));
  jobs.cancelJob(inside("api"));
  started[0].finish();
  expect(jobs.getJob(inside("api"))).toBeUndefined();
  await ahead.drawAhead(id);
  await until(() => expect(started).toHaveLength(3));
  expect(parts().slice(1)).not.toContain("api");
  expect(await boards.loadBoard(inside("api"))).toBeNull();
});
