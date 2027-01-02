import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Camera } from "@/features/board/canvas/camera";
import { attachPanZoom } from "@/features/board/canvas/pan-zoom";

let camera: Camera;
let element: HTMLElement;
let stop: () => void;

beforeEach(() => {
  vi.stubGlobal("addEventListener", () => {});
  camera = { x: 0, y: 0, scale: 1 };
  const box = { left: 0, top: 0, width: 200, height: 200 };
  element = Object.assign(new EventTarget(), { getBoundingClientRect: () => box }) as unknown as HTMLElement;
  stop = attachPanZoom(element, { getCamera: () => camera, setCamera: (next) => (camera = next) });
});
afterEach(() => {
  stop();
  vi.unstubAllGlobals();
});

function send(type: string, values: object) {
  const at = { clientX: 100, clientY: 100, deltaX: 0, deltaY: 0 };
  const event = Object.assign(new Event(type, { cancelable: true }), at, values);
  element.dispatchEvent(event);
  return event;
}

it("moves both ways when scrolled, without zooming", () => {
  expect(send("wheel", { deltaX: 30, deltaY: 20 }).defaultPrevented).toBe(true);
  expect(camera).toEqual({ x: 30, y: 20, scale: 1 });
});

it("zooms on a pinch in Chrome, and when scrolled with the command key", () => {
  send("wheel", { deltaY: -10, ctrlKey: true });
  expect(camera.scale).toBeCloseTo(Math.exp(0.1));
  send("wheel", { deltaY: -100, metaKey: true });
  expect(camera.scale).toBeCloseTo(Math.exp(0.28));
  // One click of a mouse wheel on Windows.
  send("wheel", { deltaY: -100, ctrlKey: true });
  expect(camera.scale).toBeCloseTo(Math.exp(0.46));
});

it("zooms on a pinch in Safari, once even if it also scrolls", () => {
  send("gesturestart", { scale: 1 });
  send("gesturechange", { scale: 1.5 });
  send("wheel", { deltaY: -50, ctrlKey: true });
  expect(send("gesturechange", { scale: 2 }).defaultPrevented).toBe(true);
  send("gestureend", { scale: 2 });
  expect(camera.scale).toBeCloseTo(2);
  send("wheel", { deltaY: 20 });
  expect(camera.y).toBeCloseTo(10);
});
