import { describe, expect, it } from "vitest";
import {
  drawingsIn,
  elapsedSince,
  failedDrawing,
  newProjects,
  overallState,
  toDrawing,
  withDrawing,
  withoutDrawing,
} from "@/features/drawing/drawing";

const place = { id: "acme--shop~api", names: ["shop", "API"] };
const other = { id: "acme--shop~db", names: ["shop", "DB"] };
const job = { state: "working" as const, stage: "reading" as const, filesRead: 3, startedAt: 5 };

describe("toDrawing", () => {
  it("is ready only once the job has ended and the board is there", () => {
    expect(toDrawing(place, { job, drawn: false }).state).toBe("working");
    expect(toDrawing(place, { drawn: true }).state).toBe("ready");
  });
  it("keeps working while a board that already exists is redrawn", () => {
    expect(toDrawing(place, { job, drawn: true }).state).toBe("working");
  });
  it("fails with the reason, or when the job disappeared without a board", () => {
    const failed = { ...job, state: "failed" as const, error: "No network" };
    expect(toDrawing(place, { job: failed, drawn: true })).toMatchObject({
      state: "failed",
      error: "No network",
    });
    expect(toDrawing(place, { drawn: false })).toMatchObject({ state: "failed" });
  });
});

it("keeps one drawing per board, in the order they started", () => {
  const [a, b] = [failedDrawing(place, "no"), failedDrawing(other, "no")];
  const again = toDrawing(place, { job, drawn: false });
  expect(withDrawing([a, b], again)).toEqual([again, b]);
  expect(withDrawing([a], b)).toEqual([a, b]);
  expect(withoutDrawing([a, b], place.id)).toEqual([b]);
});

it("shows minutes and seconds", () => {
  expect(elapsedSince(0, 65_400)).toBe("1:05");
  expect(elapsedSince(10, 0)).toBe("0:00");
});

it("sums up several drawings by what most needs a look", () => {
  const working = toDrawing(place, { job, drawn: false });
  const ready = toDrawing(other, { drawn: true });
  expect(overallState([working])).toBe("working");
  expect(overallState([working, ready])).toBe("ready");
  expect(overallState([working, ready, failedDrawing(place, "No network")])).toBe("failed");
});

it("shows a project only its own drawings", () => {
  const site = { id: "acme--site", names: ["site"] };
  const [api, whole] = [place, site].map((p) => toDrawing(p, { job, drawn: false }));
  const all = [api, whole];
  expect(drawingsIn(all, "acme--shop")).toEqual([api]);
  expect(drawingsIn(all, "acme--shop~db")).toEqual([api]);
  expect(drawingsIn(all, "acme--site")).toEqual([whole]);
  expect(drawingsIn(all, null)).toEqual(all);
  expect(newProjects(all, [{ id: "acme--shop" }])).toEqual([whole]);
  expect(newProjects(all, [{ id: "acme--shop" }, { id: "acme--site" }])).toEqual([]);
});
