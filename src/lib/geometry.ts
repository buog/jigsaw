export type Point = [number, number];
export type Box = { x: number; y: number; w: number; h: number };

export const clamp = (value: number, low = 0, high = 1) => Math.max(low, Math.min(high, value));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** How far `t` is from `start` to `end`, from 0 to 1. */
export const progress = (t: number, start: number, end: number) => clamp((t - start) / (end - start));
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

export function boundingBox(boxes: Box[], pad = 0): Box {
  const x = Math.min(...boxes.map((b) => b.x)) - pad;
  const y = Math.min(...boxes.map((b) => b.y)) - pad;
  return {
    x,
    y,
    w: Math.max(...boxes.map((b) => b.x + b.w)) + pad - x,
    h: Math.max(...boxes.map((b) => b.y + b.h)) + pad - y,
  };
}
