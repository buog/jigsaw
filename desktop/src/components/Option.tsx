import { cn } from "cn";
import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  id: string;
  /** Lit by the arrow keys. */
  current: boolean;
  title?: string;
  /** For a line that needs more room. */
  className?: string;
  children: ReactNode;
  /** The mouse moved over it. */
  onPoint?(): void;
  onPick(): void;
};

/** One line of a list under or above a box that is typed in. The box keeps the keyboard. */
export function Option({ id, current, title, className, children, onPoint, onPick }: Props) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Under the mouse it can be seen already, and moving it would be confusing.
    if (current && !row.current?.matches(":hover")) row.current?.scrollIntoView({ block: "nearest" });
  }, [current]);
  return (
    <div
      ref={row}
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={current}
      title={title}
      className={cn(
        "flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent",
        current && "bg-accent",
        className,
      )}
      onMouseMove={onPoint}
      // Before the click, which would take the keyboard away from the box.
      onMouseDown={(e) => {
        e.preventDefault();
        onPick();
      }}
    >
      {children}
    </div>
  );
}
