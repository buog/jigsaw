const startOfDay = (date: Date, daysAgo = 0) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysAgo).getTime();

/** A day in few words: Today, Yesterday or Dec 24. */
export function dayOf(at: string, now = new Date()) {
  const day = new Date(at);
  if (day.getTime() >= startOfDay(now)) return "Today";
  if (day.getTime() >= startOfDay(now, 1)) return "Yesterday";
  return day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** Things from today, and all before that. Leaves out what is empty. */
export function todayAndEarlier<T extends { at: string }>(items: T[], now = new Date()) {
  const isToday = ({ at }: T) => dayOf(at, now) === "Today";
  return [
    { title: "Today", items: items.filter(isToday) },
    { title: "Earlier", items: items.filter((item) => !isToday(item)) },
  ].filter((group) => group.items.length);
}
