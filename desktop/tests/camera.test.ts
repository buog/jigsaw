import { expect, it } from "vitest";
import {
  bringIntoView,
  outOfSight,
  refitCamera,
  sameCamera,
  screenOrigin,
  type Camera,
  type Viewport,
} from "@/features/board/canvas/camera";

const board = { x: 0, y: 0, w: 1000, h: 800 };
const before: Viewport = { width: 1000, height: 800, top: 28, bottom: 64 };
const half: Viewport = { ...before, bottom: 400 };
const bottomOf = (camera: Camera, view: Viewport) =>
  screenOrigin(camera, view)[1] + (board.y + board.h) * camera.scale;

it("moves a board that was dragged into the space above the chat", () => {
  const dragged = { x: 500, y: 300, scale: 0.7 };
  expect(bottomOf(dragged, before)).toBeGreaterThan(half.height - half.bottom);
  const camera = refitCamera(dragged, before, half, board);
  expect(camera.scale).toBeLessThan(dragged.scale);
  expect(bottomOf(camera, half)).toBeLessThanOrEqual(half.height - half.bottom);
});

it("stays with the part that was zoomed in on, and never zooms in further", () => {
  const camera = refitCamera({ x: 200, y: 200, scale: 2 }, before, half, board);
  expect(camera.scale).toBeGreaterThan(0.8);
  expect(camera.scale).toBeLessThan(2);
  expect(refitCamera({ x: 500, y: 400, scale: 0.2 }, before, half, board).scale).toBe(0.2);
});

it("finds the board again when it was out of sight", () => {
  const camera = refitCamera({ x: 9000, y: 9000, scale: 1 }, before, half, board);
  expect(camera.x).toBe(500);
});

const card = { x: 400, y: 300, w: 200, h: 80 };
const closeUp: Camera = { x: 500, y: 340, scale: 1 };

it("stays where it is when a part can already be read", () => {
  const camera = { x: 500, y: 400, scale: 0.8 };
  expect(bringIntoView(camera, card, before, closeUp)).toBe(camera);
});

it("moves only as far as needed to show a part that is off the edge", () => {
  const camera = { x: 1000, y: 340, scale: 1 };
  const next = bringIntoView(camera, card, before, closeUp);
  expect(next).toMatchObject({ y: 340, scale: 1 });
  expect(screenOrigin(next, before)[0] + card.x).toBe(16);
});

it("goes closer to a part that is too small to read or does not fit", () => {
  expect(bringIntoView({ x: 500, y: 400, scale: 0.5 }, card, before, closeUp)).toBe(closeUp);
  expect(bringIntoView({ x: 500, y: 400, scale: 3 }, { ...card, w: 500 }, before, closeUp)).toBe(closeUp);
  // Parts all over the board: going closer would not make them larger.
  const wide = { x: 500, y: 400, scale: 0.5 };
  expect(bringIntoView(wide, board, before, { ...wide, scale: 0.52 })).toBe(wide);
});

it("knows when the board was moved out of sight", () => {
  expect(outOfSight({ x: 500, y: 400, scale: 1 }, board, before)).toBe(false);
  expect(outOfSight({ x: 1600, y: 400, scale: 1 }, board, before)).toBe(true);
  // Only behind what floats at the bottom.
  expect(outOfSight({ x: 500, y: -350, scale: 1 }, board, before)).toBe(true);
});

it("knows when the camera has arrived, so the board can stop drawing", () => {
  const goal = { x: 500, y: 400, scale: 0.5 };
  expect(sameCamera({ ...goal, x: 500.1 }, goal, before)).toBe(true);
  expect(sameCamera({ ...goal, x: 501 }, goal, before)).toBe(false);
  expect(sameCamera({ ...goal, scale: 0.501 }, goal, before)).toBe(false);
});
