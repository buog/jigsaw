const startOfDay = (date: Date, daysAgo = 0) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysAgo).getTime();

/** A day in few words: Today, Yesterday or Dec 24. */
export function dayOf(at: string, now = new Date()) {
  const day = new Date(at);
  if (day.getTime() >= startOfDay(now)) return "Today";
  if (day.getTime() >= startOfDay(now, 1)) return "Yesterday";
  return day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ago = (count: number, unit: string) => `${count} ${unit}${count === 1 ? "" : "s"} ago`;

/** How long ago something was, such as 3 hours ago. Days go by the calendar, so they agree with the headings. */
export function agoOf(at: string, now = new Date()) {
  const day = new Date(at);
  const passed = now.getTime() - day.getTime();
  if (passed < MINUTE) return "Just now";
  if (passed < HOUR) return ago(Math.floor(passed / MINUTE), "minute");
  if (passed < DAY) return ago(Math.floor(passed / HOUR), "hour");
  // When the clocks change, a day is an hour shorter or longer.
  const days = Math.max(1, Math.round((startOfDay(now) - startOfDay(day)) / DAY));
  if (days < 7) return ago(days, "day");
  if (days < 30) return ago(Math.floor(days / 7), "week");
  if (days < 365) return ago(Math.floor(days / 30), "month");
  return ago(Math.floor(days / 365), "year");
}

/** The exact day and time, such as Dec 30, 2026, 9:37 PM. */
export const momentOf = (at: string) =>
  new Date(at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

/** The heading something goes under: Today, Yesterday, This week, Last week, or else its month. Weeks start on Monday. */
export function periodOf(at: string, now = new Date()) {
  const day = new Date(at);
  if (day.getTime() >= startOfDay(now, 1)) return dayOf(at, now);
  const sinceMonday = (now.getDay() + 6) % 7;
  if (day.getTime() >= startOfDay(now, sinceMonday)) return "This week";
  if (day.getTime() >= startOfDay(now, sinceMonday + 7)) return "Last week";
  const year = day.getFullYear() === now.getFullYear() ? undefined : "numeric";
  return day.toLocaleDateString("en-US", { month: "long", year });
}

/** Things under the headings of when they were, in the order they came in. */
export function byPeriod<T extends { at: string }>(items: T[], now = new Date()) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const title = periodOf(item.at, now);
    groups.set(title, [...(groups.get(title) ?? []), item]);
  }
  return [...groups].map(([title, within]) => ({ title, items: within }));
}
