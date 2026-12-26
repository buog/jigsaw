import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

type Props = { lines: number; className?: string; children: ReactNode };

/** The first lines of a text, with a button for the rest when there is more. */
export function Preview({ lines, className, children }: Props) {
  const text = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  // Measured again whenever the text changes, because it can still be arriving.
  useLayoutEffect(() => {
    if (text.current && !open) setCut(text.current.scrollHeight > text.current.clientHeight + 1);
  }, [children, lines, open]);
  return (
    <div className={className}>
      <div
        ref={text}
        className={open ? undefined : "[display:-webkit-box] overflow-hidden [-webkit-box-orient:vertical]"}
        style={open ? undefined : { WebkitLineClamp: lines }}
      >
        {children}
      </div>
      {cut && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="mt-0.5 rounded-sm font-sans text-[12px] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {open ? "Less" : "More"}
        </button>
      )}
    </div>
  );
}
