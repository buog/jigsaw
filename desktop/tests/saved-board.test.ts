import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { isBoard } from "@shared/saved-board";
import { board } from "./fixtures";

const ID = "acme--shop";
const context = { id: 1, emit() {} };
let data: string;
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "jigsaw-"));
  vi.stubEnv("BOARD_DATA", data);
  await mkdir(path.join(data, "boards"));
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
const write = (id: string, text: string) => writeFile(path.join(data, "boards", `${id}.json`), text);

it("takes whole boards, also from before a field was added", () => {
  expect(isBoard(board)).toBe(true);
  const older = {
    ...board,
    groups: board.groups.map(({ id, label }) => ({ id, label })),
    parts: board.parts.map((part) => ({ ...part, short: undefined })),
  };
  expect(isBoard(older)).toBe(true);
  expect(isBoard({ ...board, addedLater: 1 })).toBe(true);
});
it("turns down what would break the window", () => {
  const { parts: _, ...noParts } = board;
  expect(isBoard(noParts)).toBe(false);
  expect(isBoard({ ...board, parts: [{ id: "api" }] })).toBe(false);
  expect(isBoard({ ...board, flows: null })).toBe(false);
  expect([null, "board", []].map(isBoard)).toEqual([false, false, false]);
});
it("turns down a board that points at something that is not there", () => {
  const [wire] = board.wires;
  const [flow] = board.flows;
  const withStep = (change: object) => ({
    ...board,
    flows: [{ ...flow, steps: [{ ...flow.steps[0], ...change }] }],
  });
  expect(isBoard({ ...board, groups: board.groups.slice(1) })).toBe(false);
  expect(isBoard({ ...board, groups: [], map: "main" })).toBe(true);
  expect(isBoard({ ...board, wires: [...board.wires, { ...wire, id: "lost", to: "nowhere" }] })).toBe(false);
  expect(isBoard(withStep({}))).toBe(true);
  expect(isBoard(withStep({ focus: ["nowhere"] }))).toBe(false);
  expect(isBoard(withStep({ moves: [{ wire: "gone", label: "x" }] }))).toBe(false);
  expect(isBoard(withStep({ lines: [{ part: "nowhere", text: "x", after: 0 }] }))).toBe(false);
  expect(isBoard(withStep({ fills: [{ part: "nowhere", what: "jobs", to: 1, after: 0 }] }))).toBe(false);
});
it.each(['{"name": "Sh', JSON.stringify({ name: "Shop" })])(
  "says that a board is damaged, and does not draw it unasked: %s",
  async (text) => {
    const { handlers } = await import("../helper/handlers");
    await write(ID, text);
    expect(await handlers.open({ repo: "acme/shop" }, context)).toBe(ID);
    await handlers.draw({ board: ID }, context);
    expect(await handlers.status({ board: ID }, context)).toMatchObject({
      job: undefined,
      board: null,
      damaged: true,
    });
    expect(await handlers.progress({ board: ID }, context)).toEqual({ job: undefined, drawn: true });
    expect(await handlers.list({}, context)).toMatchObject([{ id: ID, repo: "acme/shop", name: "shop" }]);
  },
);
it("opens a board again once it is whole", async () => {
  const { handlers } = await import("../helper/handlers");
  await write(ID, JSON.stringify(board));
  expect(await handlers.status({ board: ID }, context)).toMatchObject({ board, damaged: false });
});
