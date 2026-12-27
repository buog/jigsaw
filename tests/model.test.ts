import { expect, it } from "vitest";
import { findPart, opens } from "@/features/board/model";
import { canLookInside } from "@shared/inside";
import { board } from "./fixtures";

const api = findPart(board, "api")!;

it("opens parts of the repository, but not people or parts that end in code", () => {
  expect(canLookInside("acme--shop", api)).toBe(true);
  expect(canLookInside("acme--shop~api~routes", api)).toBe(true);
  expect(canLookInside("acme--shop~api~routes", { ...api, leaf: true })).toBe(false);
  expect(canLookInside("acme--shop", findPart(board, "buyer")!)).toBe(false);
});

it("opens a card whose inside is ready, even if Claude saw nothing there to draw", () => {
  const db = { ...findPart(board, "db")!, leaf: true };
  expect(opens("acme--shop~api", db, [])).toBe(false);
  expect(opens("acme--shop~api", db, ["db"])).toBe(true);
});
