import { expect, it } from "vitest";
import { refitCamera, screenOrigin, type Camera, type Viewport } from "@/features/board/canvas/camera";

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
