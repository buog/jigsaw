export type Page<T> = { items: T[]; index: number; count: number };

/** One page of a list. An index past the end, as when the list shrinks, gives the last page. */
export function pageOf<T>(items: readonly T[], index: number, size: number): Page<T> {
  const count = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(0, index), count - 1);
  return { items: items.slice(current * size, (current + 1) * size), index: current, count };
}
