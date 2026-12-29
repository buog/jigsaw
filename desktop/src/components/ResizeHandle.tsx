import { cn } from "cn";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";

const KEY_STEP = 20;

type Props = {
  label: string;
  /** The edge of the panel that is dragged. */
  side?: "left" | "right";
  width: number;
  onResize(width: number): void;
  /** Double-clicking the edge. */
  onReset(): void;
  /** Called once the new width is settled. */
  onDone?(): void;
};

/** The inner edge of a panel. Drag it, or focus it and use the arrow keys. */
export function ResizeHandle({ label, side = "left", width, onResize, onReset, onDone }: Props) {
  /** Moving left makes a panel on the right wider, and one on the left narrower. */
  const wider = side === "left" ? -1 : 1;
  const grabbed = useRef<{ x: number; width: number } | null>(null);

  function grab(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    grabbed.current = { x: e.clientX, width };
  }
  function drag(e: PointerEvent) {
    if (grabbed.current) onResize(grabbed.current.width + wider * (e.clientX - grabbed.current.x));
  }
  function release() {
    if (!grabbed.current) return;
    grabbed.current = null;
    onDone?.();
  }
  function nudge(e: KeyboardEvent) {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!direction) return;
    e.preventDefault();
    onResize(width + wider * direction * KEY_STEP);
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={grab}
      onPointerMove={drag}
      onLostPointerCapture={release}
      onDoubleClick={onReset}
      onKeyDown={nudge}
      className={cn(
        side === "left" ? "-left-1 after:left-[3px]" : "-right-1 after:right-[3px]",
        "absolute inset-y-0 z-30 w-2 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:w-0.5 after:transition-colors hover:after:bg-foreground/20 focus-visible:after:bg-ring active:after:bg-foreground/30",
      )}
    />
  );
}
