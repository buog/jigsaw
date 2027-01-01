import { useCallback, useEffect, useState } from "react";
import { hintFor, USED, type HintId, type Shown, type Situation } from "./hints";

const KEY = "hints";
/** Someone who knows what to do is gone by then. */
const WAIT_MS = 1500;

/** Nothing is told if what was kept is damaged, or if hints are off as on the website. */
function load(): Shown | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Shown | null;
  } catch {
    return null;
  }
}
function count(id: HintId, times: (before: number) => number) {
  const shown = load();
  if (shown) localStorage.setItem(KEY, JSON.stringify({ ...shown, [id]: times(shown[id] ?? 0) }));
}

/** The hint to show now, and a way to say that a person already does what one tells. */
export function useHints({ telling, selected, hasInside }: Situation) {
  const [hint, setHint] = useState<HintId | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      const shown = load();
      const next = shown && hintFor({ telling, selected, hasInside }, shown);
      if (next) count(next, (before) => before + 1);
      setHint(next);
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
      setHint(null);
    };
  }, [telling, selected, hasInside]);

  const used = useCallback((id: HintId) => {
    count(id, () => USED);
    setHint((now) => (now === id ? null : now));
  }, []);

  useEffect(() => {
    const onWheel = (e: WheelEvent) => (e.metaKey || e.ctrlKey) && used("zoom");
    const onPinch = () => used("zoom");
    addEventListener("wheel", onWheel, { passive: true });
    addEventListener("gesturestart", onPinch);
    return () => {
      removeEventListener("wheel", onWheel);
      removeEventListener("gesturestart", onPinch);
    };
  }, [used]);
  return { hint, used };
}
