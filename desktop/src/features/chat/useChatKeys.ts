import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { holdsCommand } from "@/lib/platform";

type Keys = {
  panel: RefObject<HTMLElement | null>;
  /** Whether Escape works from anywhere, or only from inside it, since the board has its own use for it. */
  everywhere: boolean;
  onEscape(): void;
  onFocus(): void;
};

/** The keys of the open chat: Escape stops Claude or closes it, and Command-K, or Ctrl-K on Windows, goes to the box. */
export function useChatKeys(keys: Keys) {
  const latest = useRef(keys);
  useLayoutEffect(() => {
    latest.current = keys;
  });
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const { panel, everywhere, onEscape, onFocus } = latest.current;
      // A menu, list or window on top of the chat goes first.
      const onTop = document.querySelector(
        "[role=menu],[role=listbox],[role=alertdialog],[role=dialog]:not([data-chat])",
      );
      if (e.defaultPrevented || e.isComposing || onTop) return;
      const escapes = e.key === "Escape" && (everywhere || panel.current?.contains(document.activeElement));
      if (!escapes && !(holdsCommand(e) && e.key.toLowerCase() === "k")) return;
      e.preventDefault();
      if (escapes) onEscape();
      else onFocus();
    };
    // Before the board hears of it.
    addEventListener("keydown", onKeyDown, true);
    return () => removeEventListener("keydown", onKeyDown, true);
  }, []);
}
