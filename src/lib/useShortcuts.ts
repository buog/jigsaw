import { useEffect, useLayoutEffect, useRef } from "react";

type Shortcuts = Record<string, (() => void) | undefined>;

/**
 * Listens for keys such as "cmd+k", "escape" or "space" anywhere in the window.
 * Keys already used by a menu or dialog are ignored, and so is a plain key typed into a field.
 */
export function useShortcuts(shortcuts: Shortcuts) {
  const latest = useRef(shortcuts);
  useLayoutEffect(() => {
    latest.current = shortcuts;
  });
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key === " " ? "space" : e.key.toLowerCase();
      const run = latest.current[e.metaKey ? `cmd+${key}` : key];
      const plain = !e.metaKey && key !== "escape";
      const overlay = document.querySelector("[role=menu],[role=alertdialog],[role=dialog]");
      if (!run || e.defaultPrevented || overlay || (plain && e.target !== document.body)) return;
      e.preventDefault();
      run();
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, []);
}
