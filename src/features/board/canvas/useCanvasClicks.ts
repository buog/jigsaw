import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";

type Clicks = { onClickAway(): void; onDoubleClick(partId: string): void };

/**
 * Clicks on the canvas as a whole. Selecting moves the board, so the second click of a double click may land on
 * something else. It always counts for what was clicked first.
 */
export function useCanvasClicks(root: RefObject<HTMLElement | null>, clicks: Clicks) {
  const latest = useRef(clicks);
  useLayoutEffect(() => {
    latest.current = clicks;
  });

  useEffect(() => {
    const element = root.current!;
    let clicked: string | undefined;
    const onClick = (e: MouseEvent) => {
      if (e.detail > 1) return;
      const button = (e.target as Element).closest("button");
      clicked = button?.dataset.part;
      if (!button) latest.current.onClickAway();
    };
    const onDoubleClick = () => clicked && latest.current.onDoubleClick(clicked);
    element.addEventListener("click", onClick);
    element.addEventListener("dblclick", onDoubleClick);
    return () => {
      element.removeEventListener("click", onClick);
      element.removeEventListener("dblclick", onDoubleClick);
    };
  }, [root]);
}
