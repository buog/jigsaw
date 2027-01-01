import { expect, it } from "vitest";
import type { Board, Part } from "@shared/board";
import { drawnParts } from "@shared/drawn-parts";
import { filtersFor, findParts, listParts } from "@/features/find/find-parts";
import { board } from "./fixtures";

const id = "acme--shop";
const part = (name: string, more: Partial<Part> = {}): Part => ({
  ...board.parts[2],
  id: name.toLowerCase().replace(/\W/g, "_"),
  name,
  what: "",
  ...more,
});
const withParts = (...parts: Part[]): Board => ({ ...board, parts });
const api = withParts(part("Sign in", { short: "Checks who you are" }), part("Cache"));
const all = drawnParts([
  { id, board },
  { id: `${id}~api`, board: api },
  { id: `${id}~gone`, board: api },
]);
const names = (typed: string, here = id) =>
  findParts(typed, all, here).map((found) => [...found.names.slice(1), found.part.name].join("/"));

it("finds parts inside other parts, and says where they are", () => {
  expect(names("sign")).toEqual(["api/Sign in"]);
  expect(names("who checks")).toEqual(["api/Sign in"]);
  expect(all.map((one) => one.names)).toEqual([["shop"], ["shop", "api"]]);
});
it("puts the board on screen first when a name is on both", () => {
  expect(names("cache")).toEqual(["cache", "api/Cache"]);
  expect(names("cache", `${id}~api`)).toEqual(["api/Cache", "cache"]);
});
it("puts names before descriptions, and finds what a part is built with", () => {
  const boards = [
    { id, names: ["shop"], parts: [part("Mail", { what: "Sends login links" }), part("Login")] },
  ];
  expect(findParts("login", boards, id).map((found) => found.part.name)).toEqual(["Login", "Mail"]);
  expect(names("postgres")).toEqual(["db"]);
});
it("ignores accents and capitals, and finds nothing for nothing", () => {
  const boards = [{ id, names: ["shop"], parts: [part("Café")] }];
  expect(findParts("CAFE", boards, id)).toHaveLength(1);
  expect(names("  ")).toEqual([]);
  expect(names("nowhere")).toEqual([]);
});
it("lists a table once, on the map of the main ones if it is there", () => {
  const tables = drawnParts([
    { id, board },
    { id: `${id}~db`, board: { ...withParts(part("users")), map: "main" } },
    { id: `${id}~db~all_tables`, board: { ...withParts(part("users"), part("logs")), map: "all" } },
  ]);
  expect(tables[2].names).toEqual(["shop", "db", "All tables"]);
  expect(tables[2].parts.map((table) => table.name)).toEqual(["logs"]);
});
it("lists every part by board before anything is typed, this board first", () => {
  const titles = (here: string) => listParts("", all, here, "all").map(({ title }) => title);
  expect(titles(id)).toEqual(["On this board", "api"]);
  expect(titles(`${id}~api`)).toEqual(["On this board", "shop"]);
  expect(listParts("sign", all, id, "all")).toMatchObject([{ found: [{ part: { name: "Sign in" } }] }]);
  expect(listParts("nowhere", all, id, "all")).toEqual([]);
});
it("keeps one kind of part, and offers only kinds that are there", () => {
  const boards = [
    { id, names: ["shop"], parts: [part("Web", { kind: "app" }), part("Jobs", { kind: "queue" })] },
  ];
  expect(filtersFor(boards).map(({ name }) => name)).toEqual(["All", "Apps", "Data"]);
  expect(listParts("", boards, id, "data")[0].found.map((found) => found.part.name)).toEqual(["Jobs"]);
});
