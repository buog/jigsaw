import { expect, it } from "vitest";
import { agoOf, byPeriod } from "@/lib/day";

const at = (year: number, month: number, day: number) => ({
  at: new Date(year, month - 1, day, 9).toISOString(),
});
const titles = (now: Date, ...items: { at: string }[]) =>
  byPeriod(items, now).map((group) => `${group.title} ${group.items.length}`);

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
it("says how long ago something was", () => {
  const now = new Date(2026, 11, 30, 12);
  const ago = (minutes: number) => agoOf(new Date(now.getTime() - minutes * 60_000).toISOString(), now);
  const hour = 60;
  const day = 24 * hour;
  // A commit from a computer whose clock is ahead is not from the future.
  expect([-5, 0.5, 1, 59].map(ago)).toEqual(["Just now", "Just now", "1 minute ago", "59 minutes ago"]);
  expect([hour, 23 * hour, day, 6 * day].map(ago)).toEqual([
    "1 hour ago",
    "23 hours ago",
    "1 day ago",
    "6 days ago",
  ]);
  expect([7 * day, 29 * day, 30 * day, 364 * day, 800 * day].map(ago)).toEqual([
    "1 week ago",
    "4 weeks ago",
    "1 month ago",
    "12 months ago",
    "2 years ago",
  ]);
  // Late in the evening two days ago is less than 48 hours back, but not under Yesterday.
  expect(ago(37 * hour)).toBe("2 days ago");
});
