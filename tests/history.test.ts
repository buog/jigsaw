import { expect, it } from "vitest";
import {
  currentPlace,
  forget,
  HOME,
  placeAtLevel,
  placeInside,
  projectPlace,
  startHistory,
  travel,
  visit,
} from "@/features/navigation/history";

const repo = { id: "acme--shop", names: ["shop"] };
const api = placeInside(repo, { id: "api", name: "API" });
const deep = placeInside(api, { id: "routes", name: "Routes" });

it("goes in, back, forward and out", () => {
  let h = visit(visit(startHistory(repo), api), deep);
  expect(currentPlace(h)).toEqual({ id: "acme--shop~api~routes", names: ["shop", "API", "Routes"] });
  h = travel(h, -1);
  expect(currentPlace(h)).toEqual(api);
  expect(h.direction).toBe("out");
  expect(currentPlace(travel(h, 1))).toEqual(deep);
  expect(placeAtLevel(deep, 1)).toEqual(repo);
});
it("goes out to the part that was clicked, and back in without it", () => {
  const target = { type: "part", id: "db" } as const;
  const out = visit(visit(startHistory(repo), deep), placeAtLevel(deep, 1, target));
  expect(currentPlace(out)).toEqual({ ...repo, target });
  expect(currentPlace(travel(out, -1))).toEqual(deep);
});
it("forgets what was ahead when going somewhere new, and stops at the ends", () => {
  const h = visit(travel(visit(startHistory(HOME), repo), -1), { id: "x--y", names: ["y"] });
  expect(h.places).toHaveLength(2);
  expect(travel(h, 1)).toBe(h);
  expect(visit(h, currentPlace(h))).toBe(h);
});
it("cannot go back into a project that was removed", () => {
  const other = { id: "acme--site", names: ["site"] };
  const h = visit(visit(visit(startHistory(repo), other), repo), api);
  const left = forget(h, "acme--shop", other);
  expect(left.places).toEqual([other]);
  expect(currentPlace(left)).toEqual(other);
  expect(currentPlace(forget(startHistory(repo), "acme--shop", HOME))).toEqual(HOME);
});
it("finds the top board of a project from anywhere inside it", () => {
  expect(projectPlace("acme--shop")).toEqual(repo);
  expect(projectPlace("acme--shop~api~routes")).toEqual(repo);
});
