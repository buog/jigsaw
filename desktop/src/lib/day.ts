const startOfDay = (date: Date, daysAgo = 0) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysAgo).getTime();

/** A day in few words: Today, Yesterday or Dec 24. */
export function dayOf(at: string, now = new Date()) {
  const day = new Date(at);
  if (day.getTime() >= startOfDay(now)) return "Today";
  if (day.getTime() >= startOfDay(now, 1)) return "Yesterday";
  return day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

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
  return [...groups].map(([title, items]) => ({ title, items }));
}
