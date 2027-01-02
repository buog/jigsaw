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
  data = await mkdtemp(path.join(tmpdir(), "jigsaw-ahead-"));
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
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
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
  // Or they would begin during the next test.
  await until(() => expect(started).toHaveLength(4));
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
it("draws the other parts of the project too while the person is inside one", async () => {
  await boards.saveBoard(inside("web"), board);
  await ahead.drawAhead(inside("web"));
  for (let i = 0; i < 9; i++) {
    await until(() => expect(started.length).toBeGreaterThan(i));
    started[i].finish();
  }
  await until(() => expect(ahead.isDrawingAhead()).toBe(false));
  // What is on screen comes first. They run two at a time, so further on the order can differ a little.
  expect(parts().slice(0, 4)).toEqual([...new Set(parts().slice(0, 4))]);
  expect((await boards.drawnInside(inside("web"))).toSorted()).toEqual(["api", "db", "jobs", "mail", "web"]);
  expect((await boards.drawnInside(id)).toSorted()).toEqual(["api", "db", "jobs", "mail", "web"]);
});
it("goes on with a new project by itself, also when the person goes to another one", async () => {
  const other = "acme--blog";
  const web = board.parts.filter((p) => p.id === "web");
  await boards.saveBoard(other, { ...board, parts: web, wires: [], flows: [] });
  const { handlers } = await import("../helper/handlers");
  await handlers.draw({ board: id, again: true }, { id: 1, emit: () => {} });
  await until(() => expect(started).toHaveLength(1));
  expect(parts()).toEqual([undefined]);
  started[0].finish();
  // Nobody has opened the board yet.
  await until(() => expect(started).toHaveLength(3));
  await ahead.drawAhead(other);
  for (let i = 1; i < 7; i++) {
    await until(() => expect(started.length).toBeGreaterThan(i));
    started[i].finish();
  }
  await until(() => expect(ahead.isDrawingAhead()).toBe(false));
  expect((await boards.drawnInside(id)).toSorted()).toEqual(["api", "db", "jobs", "mail", "web"]);
  expect(await boards.drawnInside(other)).toEqual(["web"]);
  await boards.deleteBoards(other);
});
it("draws no parts of a new project when that is turned off", async () => {
  const { saveSettings } = await import("../helper/storage/settings");
  await saveSettings({ drawAhead: false });
  await ahead.drawPartsOf(id);
  expect(ahead.isDrawingAhead()).toBe(false);
  await saveSettings({ drawAhead: true });
});
