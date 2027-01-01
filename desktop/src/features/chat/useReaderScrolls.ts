import { useEffect, useRef, type RefObject } from "react";

/** A scroll goes on for a moment after the key or the finger that started it. */
const GOES_ON_MS = 500;
const KEYS_UP = ["ArrowUp", "PageUp", "Home"];
const isUp = ({ key, shiftKey, target }: KeyboardEvent) =>
  (KEYS_UP.includes(key) || (key === " " && shiftKey)) &&
  !(target as HTMLElement).closest?.("textarea, input");

/** Tells whether the person is scrolling a box up now: with a wheel, a trackpad, a key or its scrollbar. */
export function useReaderScrolls(box: RefObject<HTMLElement | null>) {
  const held = useRef(false);
  const lastAt = useRef(-Infinity);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const ends = new AbortController();
    const options = { passive: true, signal: ends.signal };
    const now = () => void (lastAt.current = performance.now());
    element.addEventListener("wheel", (e) => e.deltaY < 0 && now(), options);
    element.addEventListener("touchmove", now, options);
    // Its scrollbar, or text that is being selected.
    element.addEventListener("pointerdown", () => void (held.current = true), options);
    const letGo = () => {
      if (held.current) now();
      held.current = false;
    };
    addEventListener("pointerup", letGo, options);
    addEventListener("pointercancel", letGo, options);
    // The box scrolls with these keys without having the focus.
    addEventListener("keydown", (e) => isUp(e) && now(), options);
    return () => ends.abort();
  }, [box]);
  return () => held.current || performance.now() - lastAt.current < GOES_ON_MS;
}
