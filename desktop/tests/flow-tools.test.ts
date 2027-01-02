import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { fitsBoard } from "@/features/board/story/steps";
import { flowTools } from "../helper/claude/flow-tools";
import { board } from "./fixtures";

let root: string;
beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "jigsaw-"));
  await mkdir(path.join(root, "src"));
  await writeFile(path.join(root, "src/main.ts"), "start()\n");
});
afterAll(() => rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));

function setUp() {
  const emit = vi.fn();
  const tools = flowTools(root, board, emit);
  const use = async (name: string, input: object) =>
    (await tools.find((t) => t.name === name)!.handler(input as never, {})) as {
      isError: boolean;
      content: { text: string }[];
    };
  return { emit, use };
}
const [flow] = board.flows;

it("offers and plays only flows that the board has", async () => {
  const { emit, use } = setUp();
  expect((await use("play_flow", { flow: "gone" })).isError).toBe(true);
  expect((await use("offer_flow", { title: "Gone", flow: "gone" })).isError).toBe(true);
  expect(emit).not.toHaveBeenCalled();
  await use("offer_flow", { title: "A refund" });
  await use("play_flow", { flow: "buy" });
  expect(emit.mock.calls).toEqual([
    [{ type: "offer", title: "A refund", flow: undefined }],
    [{ type: "flow", flow }],
  ]);
});
it("shows a new flow only when its wires exist, something moves and the code backs it up", async () => {
  const { emit, use } = setUp();
  const [first, second] = flow.steps;
  const wrong = [
    { ...first, moves: [{ wire: "teleport", label: "x" }] },
    { ...second, proof: { file: "src/main.ts", quote: "never written" } },
  ];
  const { isError, content } = await use("make_flow", { ...flow, id: "new", steps: wrong });
  expect(isError).toBe(true);
  expect(content[0].text).toContain("unknown wire teleport");
  expect(content[0].text).toContain("the quote was not found");
  const still = { ...first, moves: [] };
  expect((await use("make_flow", { ...flow, steps: [first, still] })).content[0].text).toContain(
    "nothing moves",
  );
  expect(emit).not.toHaveBeenCalled();
  await use("make_flow", { ...flow, id: "new" });
  expect(emit).toHaveBeenCalledWith({ type: "flow", flow: expect.objectContaining({ id: "new" }) });
});
it("knows when a board has changed too much for a flow", () => {
  expect(fitsBoard(board, flow)).toBe(true);
  expect(fitsBoard({ ...board, wires: board.wires.filter((w) => w.id !== "save") }, flow)).toBe(false);
});
