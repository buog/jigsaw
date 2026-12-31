import { expect, it } from "vitest";
import { byPeriod } from "@/lib/day";

const at = (year: number, month: number, day: number) => ({
  at: new Date(year, month - 1, day, 9).toISOString(),
});
const titles = (now: Date, ...items: { at: string }[]) =>
  byPeriod(items, now).map(({ title, items }) => `${title} ${items.length}`);

it("puts things under the day, the week or the month they are from", () => {
  const wednesday = new Date(2026, 11, 30, 12);
  const days = [at(2026, 12, 30), at(2026, 12, 30), at(2026, 12, 29), at(2026, 12, 28), at(2026, 12, 27)];
  expect(
    titles(wednesday, ...days, at(2026, 12, 21), at(2026, 12, 20), at(2026, 11, 2), at(2025, 11, 2)),
  ).toEqual([
    "Today 2",
    "Yesterday 1",
    "This week 1",
    "Last week 2",
    "December 1",
    "November 1",
    "November 2025 1",
  ]);
});
it("starts weeks on Monday, and knows yesterday across a week and a year", () => {
  expect(titles(new Date(2026, 11, 28, 12), at(2026, 12, 27), at(2026, 12, 26))).toEqual([
    "Yesterday 1",
    "Last week 1",
  ]);
  expect(titles(new Date(2027, 0, 3, 12), at(2026, 12, 28), at(2026, 12, 27))).toEqual([
    "This week 1",
    "Last week 1",
  ]);
  expect(titles(new Date(2027, 0, 1, 12), at(2026, 12, 31))).toEqual(["Yesterday 1"]);
});
