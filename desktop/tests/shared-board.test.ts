import { mkdtemp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { Board } from "@shared/board";
import { isBoardId, isShared, projectName, repoOf } from "@shared/board-id";
import { canLookInside } from "@shared/inside";
import { addNote, readNote } from "@shared/png-note";
import { fromShared, toShare } from "@shared/shared-board";
import { wrap } from "@/features/share/paint-board";
import { layoutBoard } from "@/features/board/layout";
import { board } from "./fixtures";

const SECRET = "SECRET";
/** A board with something private in every place that a board has for it. */
const hidden = { file: `src/${SECRET}.ts`, quote: `const key = "${SECRET}"`, line: 7 };
const real = {
  ...board,
  repo: `acme/${SECRET}`,
  sha: SECRET,
  questions: [SECRET],
  changes: [{ sha: SECRET, title: SECRET }],
  addedLater: SECRET,
  parts: board.parts.map((part) => ({
    ...part,
    proof: [hidden],
    addedLater: SECRET,
    basics: [{ label: "Type", value: "Postgres", proof: hidden }],
    how: [{ text: "It tries again twice.", proof: hidden }],
    rows: [{ label: "orders", what: "Every order", proof: hidden }],
  })),
  wires: board.wires.map((wire) => ({ ...wire, proof: hidden })),
  flows: board.flows.map((flow) => ({
    ...flow,
    steps: flow.steps.map((step) => ({ ...step, proof: hidden })),
  })),
} as unknown as Board;
const boards = [
  { inside: "", board: real },
  { inside: "api", board: real },
  { inside: "api~jobs", board: real },
];

let data: string;
beforeAll(async () => {
  data = await mkdtemp(path.join(tmpdir(), "shared-"));
  vi.stubEnv("BOARD_DATA", data);
});
afterAll(async () => {
  vi.unstubAllEnvs();
  await rm(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

it("shares no code, file names, commits or anything it does not know", () => {
  expect(JSON.stringify(real)).toContain(SECRET);
  expect(JSON.stringify(toShare(boards))).not.toContain(SECRET);
});

it("brings back the same board, in the same places", () => {
  const back = fromShared(JSON.parse(JSON.stringify(toShare(boards))))!;
  expect(back.map(({ inside }) => inside)).toEqual(["", "api", "api~jobs"]);
  expect(layoutBoard(back[0].board)).toEqual(layoutBoard(real));
  expect(back[0].board.parts[2]).toMatchObject({ how: [{ text: "It tries again twice." }], proof: [] });
});

it("refuses boards that do not fit together", () => {
  const sent = () => JSON.parse(JSON.stringify(toShare(boards)));
  const withBoards = (change: (boards: { inside: string; board: Board }[]) => void) => {
    const copy = sent();
    change(copy.boards);
    return fromShared(copy);
  };
  expect(withBoards(() => {})).not.toBeNull();
  expect(fromShared(null)).toBeNull();
  expect(fromShared({ ...sent(), version: 2 })).toBeNull();
  expect(withBoards((all) => all.shift())).toBeNull();
  expect(withBoards((all) => all.splice(1, 1))).toBeNull();
  expect(withBoards((all) => (all[1].inside = "nothing_there"))).toBeNull();
  expect(withBoards((all) => (all[1].inside = "../../elsewhere"))).toBeNull();
  expect(withBoards((all) => (all[1].inside = ""))).toBeNull();
  expect(withBoards((all) => (all[0].board.wires[0].to = "nobody"))).toBeNull();
  expect(withBoards((all) => ((all[0].board.parts[0] as { name: unknown }).name = { a: 1 }))).toBeNull();
});

const PIXEL = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="),
  (letter) => letter.charCodeAt(0),
);

it("keeps a text in a picture", async () => {
  const text = JSON.stringify({ name: "Zoë’s shop 🧩", long: "x".repeat(100_000) });
  const picture = await addNote(PIXEL, text);
  expect(picture.length).toBeLessThan(2000);
  expect(await readNote(picture)).toBe(text);
  expect(await readNote(PIXEL)).toBeNull();
  expect(await readNote(new Uint8Array(40))).toBeNull();
  expect(await readNote(picture.slice(0, picture.length - 60))).toBeNull();
});

it("does not open a picture that holds more than fits in memory", async () => {
  expect(await readNote(await addNote(PIXEL, "x".repeat(21_000_000)))).toBeNull();
});

it("opens a shared board as a project of its own, which nothing can be drawn in", async () => {
  await mkdir(path.join(data, "boards"), { recursive: true });
  for (const { inside, board: one } of boards)
    await writeFile(
      path.join(data, "boards", `acme--shop${inside && "~"}${inside}.json`),
      JSON.stringify(one),
    );
  const { addShared, boardsToShare } = await import("../helper/storage/shared-boards");
  const { loadBoard, drawnInside, listRepositories } = await import("../helper/storage/boards");
  const { startJob } = await import("../helper/drawing/jobs");
  const { newsOf } = await import("../helper/drawing/news");
  const { codeRoot } = await import("../helper/storage/folders");

  const id = await addShared(JSON.parse(JSON.stringify(await boardsToShare("acme--shop"))));
  expect(isBoardId(id) && isShared(id)).toBe(true);
  expect([projectName(id), repoOf(id)]).toEqual(["shop", "shop"]);
  expect((await loadBoard(`${id}~api`))?.name).toBe("api");
  expect(await drawnInside(id)).toEqual(["api"]);
  expect((await listRepositories()).map((one) => one.id)).toContain(id);
  expect(await addShared(await boardsToShare("acme--shop"))).toBe(id);
  // From inside a part, that part is the project.
  const part = await addShared(await boardsToShare("acme--shop~api"));
  expect(await drawnInside(part)).toEqual(["jobs"]);

  expect(board.parts.some((one) => canLookInside(id, one))).toBe(false);
  expect(() => startJob(id)).toThrow("picture");
  await expect(codeRoot(id)).rejects.toThrow("picture");
  expect(await newsOf(id, true)).toBeNull();
  await expect(addShared({ version: 1 })).rejects.toThrow("damaged");
  expect((await readdir(path.join(data, "boards"))).every((file) => file.endsWith(".json"))).toBe(true);
});

it("breaks text between words and cuts what is too long", () => {
  const measure = (text: string) => text.length;
  expect(wrap(measure, "keeps every order", 11, 2)).toEqual(["keeps every", "order"]);
  expect(wrap(measure, "keeps every order that was placed", 11, 2)).toEqual(["keeps every", "order that…"]);
});
