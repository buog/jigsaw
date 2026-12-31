import { expect, it } from "vitest";
import { isOpen, summaryOf, type Work } from "@shared/chat";

const DAY = 24 * 60 * 60_000;
const now = Date.now();
const open = (days: number, work?: Work["state"]) =>
  isOpen({ at: new Date(now - days * DAY).toISOString(), work }, now);

it("closes a question after a day, and a change that waits after a week", () => {
  expect([open(0.5), open(1.5)]).toEqual([true, false]);
  expect([open(6, "ready"), open(8, "ready")]).toEqual([true, false]);
  expect([open(6, "planned"), open(8, "planned")]).toEqual([true, false]);
});
it("closes what was committed or undone at once, and never what is being made", () => {
  expect([open(0, "committed"), open(0, "undone"), open(30, "making")]).toEqual([false, false, true]);
  expect(open(3, "kept")).toBe(true);
});
it("closes what the person closed, until something is added or made", () => {
  const at = new Date(now).toISOString();
  const later = new Date(now + 1).toISOString();
  expect(isOpen({ at, closed: at, work: "ready" }, now)).toBe(false);
  expect(isOpen({ at: later, closed: at }, now)).toBe(true);
  expect(isOpen({ at, closed: at, work: "making" }, now)).toBe(true);
});
it("finds a chat on every part it was about", () => {
  const work: Work = {
    state: "kept",
    title: "Failed emails are tried again",
    parts: ["mail", "jobs"],
    place: { id: "acme--shop", names: ["shop"] },
    differences: [],
    files: 1,
  };
  const turns = [{ question: "fix it", answer: "" }];
  expect(
    summaryOf({ id: "a", at: "", turns, work, title: work.title, parts: ["acme--shop~mail"] }),
  ).toMatchObject({
    title: "Failed emails are tried again",
    parts: ["acme--shop~mail", "acme--shop~jobs"],
    work: "kept",
  });
});
