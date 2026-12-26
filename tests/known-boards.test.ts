import { expect, it } from "vitest";
import { reuseBoards } from "@/features/board/known-boards";
import { board } from "./fixtures";

const reply = (madeAt = board.madeAt) => ({
  board: { ...board, madeAt },
  outer: [{ board: { ...board }, part: "api" }],
});

it("keeps the same objects until a board is drawn again", () => {
  const first = reuseBoards("acme--shop~api", null, reply());
  const second = reuseBoards("acme--shop~api", first, reply());
  expect(second.board).toBe(first.board);
  expect(second.outer).toBe(first.outer);

  const redrawn = reuseBoards("acme--shop~api", second, reply("2026-02-01T00:00:00Z"));
  expect(redrawn.board).not.toBe(first.board);
  expect(redrawn.outer).toBe(first.outer);
});
it("knows a board again when it is reached from the outside", () => {
  const inside = reuseBoards("acme--shop~api", null, reply());
  const outside = reuseBoards("acme--shop", null, { board: { ...board }, outer: [] });
  expect(outside.board).toBe(inside.outer![0].board);
});
