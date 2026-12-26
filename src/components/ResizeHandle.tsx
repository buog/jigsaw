import { useRef, type KeyboardEvent, type PointerEvent } from "react";

const KEY_STEP = 20;

type Props = {
  label: string;
  width: number;
  onResize(width: number): void;
  /** Double-clicking the edge. */
  onReset(): void;
  /** Called once the new width is settled. */
  onDone?(): void;
};

/** The left edge of a panel on the right. Drag it, or focus it and use the arrow keys. */
export function ResizeHandle({ label, width, onResize, onReset, onDone }: Props) {
  const grabbed = useRef<{ x: number; width: number } | null>(null);

  function grab(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    grabbed.current = { x: e.clientX, width };
  }
  function drag(e: PointerEvent) {
    if (grabbed.current) onResize(grabbed.current.width + grabbed.current.x - e.clientX);
  }
  function release() {
    if (!grabbed.current) return;
    grabbed.current = null;
    onDone?.();
  }
  function nudge(e: KeyboardEvent) {
    const direction = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
    if (!direction) return;
    e.preventDefault();
    onResize(width + direction * KEY_STEP);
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
      className="absolute inset-y-0 -left-1 z-10 w-2 cursor-col-resize touch-none outline-none after:absolute after:inset-y-0 after:left-[3px] after:w-0.5 after:transition-colors hover:after:bg-foreground/20 focus-visible:after:bg-ring active:after:bg-foreground/30"
    />
  );
}
