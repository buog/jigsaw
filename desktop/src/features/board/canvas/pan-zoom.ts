import type { Point } from "@/lib/geometry";
import { panBy, zoomAt, type Camera } from "./camera";

const DRAG_THRESHOLD = 6;
/** What one click of a mouse wheel scrolls at the least. */
const WHEEL_NOTCH = 50;
type Target = {
  getCamera(): Camera;
  /** `direct` keeps right up with the fingers, as scrolling does everywhere else. */
  setCamera(camera: Camera, direct?: boolean): void;
};
/** How Safari, and so the Mac app, tells about a pinch. `scale` counts from the start of it. */
type GestureEvent = UIEvent & { scale: number; clientX: number; clientY: number };

/** Drag and scroll move the camera, pinch and ⌘ or ctrl scroll zoom it. Returns a function that stops listening. */
export function attachPanZoom(element: HTMLElement, { getCamera, setCamera }: Target) {
  const pointers = new Map<number, Point>();
  const listeners = new AbortController();
  const { signal } = listeners;
  let travelled = 0;
  /** How far the pinch that is going on has come. */
  let pinched: number | null = null;

  element.addEventListener(
    "pointerdown",
    (e) => {
      if (!pointers.size) travelled = 0;
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
    },
    { signal },
  );

  addEventListener(
    "pointermove",
    (e) => {
      const before = pointers.get(e.pointerId);
      if (!before) return;
      // The button was let go where we could not see it, such as outside the window.
      if (!e.buttons) return void pointers.delete(e.pointerId);
      const [dx, dy] = [e.clientX - before[0], e.clientY - before[1]];
      travelled += Math.abs(dx) + Math.abs(dy);
      if (travelled < DRAG_THRESHOLD) return;
      const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const spread = (p: Point) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1;
        const zoomed = zoomAt(
          getCamera(),
          spread([e.clientX, e.clientY]) / spread(before),
          fromCentre(element, other),
        );
        setCamera(panBy(zoomed, dx / 2, dy / 2));
      } else setCamera(panBy(getCamera(), dx, dy));
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
    },
    { signal },
  );

  const release = (e: PointerEvent) => pointers.delete(e.pointerId);
  addEventListener("pointerup", release, { signal });
  addEventListener("pointercancel", release, { signal });

  // Letting go after a drag must not count as clicking the card underneath.
  element.addEventListener(
    "click",
    (e) => {
      if (e.detail > 0 && travelled >= DRAG_THRESHOLD) e.stopPropagation();
    },
    { signal, capture: true },
  );

  element.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      // This pinch is already followed below.
      if (pinched !== null) return;
      if (!e.ctrlKey && !e.metaKey) return setCamera(panBy(getCamera(), -e.deltaX, -e.deltaY), true);
      // Chrome and Windows tell about a pinch as scrolling with ctrl, in small bits. A mouse wheel goes in big ones.
      const speed = e.ctrlKey && Math.abs(e.deltaY) < WHEEL_NOTCH ? 0.01 : 0.0018;
      const at = fromCentre(element, [e.clientX, e.clientY]);
      setCamera(zoomAt(getCamera(), Math.exp(-e.deltaY * speed), at), true);
    },
    { signal, passive: false },
  );

  const onPinch = (run: (e: GestureEvent) => void) => (e: Event) => {
    e.preventDefault();
    run(e as GestureEvent);
  };
  element.addEventListener(
    "gesturestart",
    onPinch((e) => (pinched = e.scale)),
    { signal },
  );
  element.addEventListener(
    "gesturechange",
    onPinch((e) => {
      const at = fromCentre(element, [e.clientX, e.clientY]);
      setCamera(zoomAt(getCamera(), e.scale / (pinched ?? 1), at), true);
      pinched = e.scale;
    }),
    { signal },
  );
  element.addEventListener(
    "gestureend",
    onPinch(() => (pinched = null)),
    { signal },
  );

  return () => listeners.abort();
}

function fromCentre(element: HTMLElement, [x, y]: Point): Point {
  const r = element.getBoundingClientRect();
  return [x - r.left - r.width / 2, y - r.top - r.height / 2];
}
