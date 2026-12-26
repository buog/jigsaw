import { expect, it } from "vitest";
import { canLookInside, findPart, groupsBeside } from "@/features/board/model";
import { board } from "./fixtures";

const api = findPart(board, "api")!;

it("opens parts of the repository, but not people or parts that end in code", () => {
  expect(canLookInside("acme--shop", api)).toBe(true);
  expect(canLookInside("acme--shop~api~routes", api)).toBe(true);
  expect(canLookInside("acme--shop~api~routes", { ...api, leaf: true })).toBe(false);
  expect(canLookInside("acme--shop", findPart(board, "buyer")!)).toBe(false);
});

it("lists the groups beside a group once each, with the parts it reaches there", () => {
  const beside = (id: string) =>
    groupsBeside(board, id).map(({ group, parts }) => [group.id, parts.map((p) => p.id)]);
  expect(beside("back")).toEqual([
    ["front", ["web"]],
    ["data", ["db", "cache"]],
  ]);
  expect(beside("front")).toEqual([["back", ["api"]]]);
});
