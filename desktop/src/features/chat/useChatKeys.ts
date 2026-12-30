import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

type Keys = {
  panel: RefObject<HTMLElement | null>;
  /** Whether Escape closes the chat from anywhere, or only from inside it, since the board has its own use for it. */
  everywhere: boolean;
  onClose(): void;
  onFocus(): void;
};

/** The keys of the open chat: Escape closes it, and Command-K goes to the box. */
export function useChatKeys(keys: Keys) {
  const latest = useRef(keys);
  useLayoutEffect(() => {
    latest.current = keys;
  });
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const { panel, everywhere, onClose, onFocus } = latest.current;
      // A menu, list or window on top of the chat goes first.
      const onTop = document.querySelector(
        "[role=menu],[role=listbox],[role=alertdialog],[role=dialog]:not([data-chat])",
      );
      if (e.defaultPrevented || e.isComposing || onTop) return;
      const closes = e.key === "Escape" && (everywhere || panel.current?.contains(document.activeElement));
      if (!closes && !(e.metaKey && e.key.toLowerCase() === "k")) return;
      e.preventDefault();
      if (closes) onClose();
      else onFocus();
    };
    // Before the board hears of it.
    addEventListener("keydown", onKeyDown, true);
    return () => removeEventListener("keydown", onKeyDown, true);
  }, []);
}
