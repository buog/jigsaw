import type { Box } from "@/lib/geometry";
import type { Layout } from "./types";

/** Moves a whole board. */
export function translate(layout: Layout, dx: number, dy: number): Layout {
  const move = <T extends Box>(b: T): T => ({ ...b, x: b.x + dx, y: b.y + dy });
  return {
    ...move(layout),
    groups: mapValues(layout.groups, move),
    parts: mapValues(layout.parts, move),
    wires: mapValues(layout.wires, (points) => points.map(([x, y]) => [x + dx, y + dy])),
  };
}

export const mapValues = <A, B>(
  record: Record<string, A>,
  map: (value: A, key: string) => B,
): Record<string, B> =>
  Object.fromEntries(Object.entries(record).map(([key, value]) => [key, map(value, key)]));
