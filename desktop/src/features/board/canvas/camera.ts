import { clamp, lerp, type Box, type Point } from "@/lib/geometry";

/** What the canvas looks at: a point on the board, and how large to draw it. */
export type Camera = { x: number; y: number; scale: number };
/** The canvas on screen. `top` and `bottom` are kept clear for controls. */
export type Viewport = { width: number; height: number; top: number; bottom: number };

const MIN_SCALE = 0.12;
const MAX_SCALE = 3;
const SIDE_MARGIN = 28;
/** The closest it goes on its own. */
const READING_SCALE = 1;
/** From here on, the text on a card can be read. */
const READABLE_SCALE = 0.75;
/** Zooming in by less than this is not worth moving for. */
const WORTH_ZOOMING = 1.25;
/** What is brought into view stays this far from the edges, in pixels on screen. */
const EDGE = 16;
/** With less than this of the board on screen, it counts as out of sight. */
const SLIVER = 24;
/** Moving by less than this, in pixels on screen, changes nothing that can be seen. */
const UNSEEN = 0.1;
/** How much of the free space to fill, so nothing sits tight against the edges. */
const FILL = 0.88;

/** Shows all of a box in the middle of the free space, with some room around it. */
export function fitCamera(box: Box, view: Viewport, maxScale = READING_SCALE): Camera {
  const scale = clamp(
    FILL * Math.min((view.width - 2 * SIDE_MARGIN) / box.w, (view.height - view.top - view.bottom) / box.h),
    MIN_SCALE,
    maxScale,
  );
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 + (view.bottom - view.top) / 2 / scale, scale };
}

/**
 * The same part of the board in another free space, such as above an open chat. Never larger than it was, and without
 * the empty space around the board.
 */
export function refitCamera(seen: Camera, before: Viewport, now: Viewport, board: Box): Camera {
  const [x, y] = screenOrigin(seen, before);
  const at = (screen: number, origin: number) => (screen - origin) / seen.scale;
  const left = Math.max(board.x, at(0, x));
  const right = Math.min(board.x + board.w, at(before.width, x));
  const top = Math.max(board.y, at(before.top, y));
  const bottom = Math.min(board.y + board.h, at(before.height - before.bottom, y));
  // The board was out of sight.
  if (right <= left || bottom <= top) return fitCamera(board, now);
  return fitCamera({ x: left, y: top, w: right - left, h: bottom - top }, now, seen.scale);
}

/**
 * Brings a box into view with as little movement as possible. Gives the same camera back if it can already be read
 * where it is. `closeUp` is where to look if it cannot.
 */
export function bringIntoView(camera: Camera, box: Box, view: Viewport, closeUp: Camera): Camera {
  const { scale } = camera;
  if (scale < READABLE_SCALE && closeUp.scale > scale * WORTH_ZOOMING) return closeUp;
  const [x, y] = screenOrigin(camera, view);
  const dx = shift(x + box.x * scale, box.w * scale, EDGE, view.width - EDGE);
  const dy = shift(y + box.y * scale, box.h * scale, view.top + EDGE, view.height - view.bottom - EDGE);
  if (dx === null || dy === null) return closeUp;
  return dx || dy ? panBy(camera, dx, dy) : camera;
}

/** How far to move something to have it between two edges. Null if it is too large for that. */
function shift(start: number, size: number, low: number, high: number) {
  if (size > high - low) return null;
  return clamp(start, low, high - size) - start;
}

/** Whether nothing of a box is left in the free space, or so little that it is easy to miss. */
export function outOfSight(camera: Camera, box: Box, view: Viewport) {
  const [x, y] = screenOrigin(camera, view);
  const [left, top] = [x + box.x * camera.scale, y + box.y * camera.scale];
  return (
    left + box.w * camera.scale < SLIVER ||
    left > view.width - SLIVER ||
    top + box.h * camera.scale < view.top + SLIVER ||
    top > view.height - view.bottom - SLIVER
  );
}

/** Whether two cameras show the same, give or take less than anyone can see. */
export function sameCamera(a: Camera, b: Camera, view: Viewport) {
  const near = Math.abs(a.x - b.x) * b.scale < UNSEEN && Math.abs(a.y - b.y) * b.scale < UNSEEN;
  // At the edges of the screen, zooming moves things the most.
  return near && Math.abs(a.scale / b.scale - 1) * Math.max(view.width, view.height) < UNSEEN;
}

/** Zoom changes by ratio, so it feels even at every size. */
export const blendCameras = (a: Camera, b: Camera, k: number): Camera => ({
  x: lerp(a.x, b.x, k),
  y: lerp(a.y, b.y, k),
  scale: Math.exp(lerp(Math.log(a.scale), Math.log(b.scale), k)),
});

export const panBy = (c: Camera, dx: number, dy: number): Camera => ({
  ...c,
  x: c.x - dx / c.scale,
  y: c.y - dy / c.scale,
});

/** Zooms while keeping the board under `at` (measured from the middle of the canvas) in place. */
export function zoomAt(c: Camera, factor: number, [ax, ay]: Point): Camera {
  const scale = clamp(c.scale * factor, MIN_SCALE, MAX_SCALE);
  return { x: c.x + ax / c.scale - ax / scale, y: c.y + ay / c.scale - ay / scale, scale };
}

/** Moves board (0, 0) to its place on screen. */
export const screenOrigin = (c: Camera, view: Viewport): Point => [
  view.width / 2 - c.x * c.scale,
  view.height / 2 - c.y * c.scale,
];
