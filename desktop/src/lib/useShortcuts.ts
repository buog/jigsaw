import { useEffect, useLayoutEffect, useRef } from "react";
import { holdsCommand } from "./platform";

type Shortcuts = Record<string, (() => void) | undefined>;

/**
 * Listens for keys such as "cmd+k", "alt+arrowup", "escape" or "space" anywhere in the window. "cmd" is Ctrl on Windows.
 * Keys already used by a menu or dialog are ignored, and so are those that mean something else in a field.
 */
export function useShortcuts(shortcuts: Shortcuts) {
  const latest = useRef(shortcuts);
  useLayoutEffect(() => {
    latest.current = shortcuts;
  });
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key === " " ? "space" : e.key.toLowerCase();
      const command = holdsCommand(e);
      const run = latest.current[`${command ? "cmd+" : ""}${e.altKey ? "alt+" : ""}${key}`];
      const plain = !command && !e.altKey && key !== "escape";
      const edits = (e.altKey || key === "enter") && isField(e.target);
      const overlay = document.querySelector("[role=menu],[role=alertdialog],[role=dialog]");
      if (!run || e.defaultPrevented || overlay || edits || (plain && e.target !== document.body)) return;
      e.preventDefault();
      run();
    };
    addEventListener("keydown", onKeyDown);
    return () => removeEventListener("keydown", onKeyDown);
  }, []);
}

const isField = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.matches("input, textarea, select") || target.isContentEditable);
