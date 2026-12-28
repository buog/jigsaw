const startOfDay = (date: Date, daysAgo = 0) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysAgo).getTime();

/** A day in few words: Today, Yesterday or Dec 24. */
export function dayOf(at: string, now = new Date()) {
  const day = new Date(at);
  if (day.getTime() >= startOfDay(now)) return "Today";
  if (day.getTime() >= startOfDay(now, 1)) return "Yesterday";
  return day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Things under the day they happened, in the order they came. */
export function groupByDay<T extends { at: string }>(items: T[], now = new Date()) {
  const groups: { day: string; items: T[] }[] = [];
  for (const item of items) {
    const day = dayOf(item.at, now);
    const known = groups.find((group) => group.day === day);
    if (known) known.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}
