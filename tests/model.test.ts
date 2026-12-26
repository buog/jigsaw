import { expect, it } from "vitest";
import { canLookInside, connectionsAcross, findPart } from "@/features/board/model";
import { board } from "./fixtures";

const api = findPart(board, "api")!;

it("opens parts of the repository, but not people or parts that end in code", () => {
  expect(canLookInside("acme--shop", api)).toBe(true);
  expect(canLookInside("acme--shop~api~routes", api)).toBe(true);
  expect(canLookInside("acme--shop~api~routes", { ...api, leaf: true })).toBe(false);
  expect(canLookInside("acme--shop", findPart(board, "buyer")!)).toBe(false);
});

it("lists what crosses the edge of a group, not what stays inside it", () => {
  const across = (group: string) =>
    connectionsAcross(board, group).map((c) => [c.wire.id, c.other.id, c.outgoing]);
  expect(across("back")).toEqual([
    ["order", "web", false],
    ["save", "db", true],
    ["read", "cache", true],
    ["scan", "db", true],
  ]);
  expect(across("front")).toEqual([["order", "api", true]]);
});
