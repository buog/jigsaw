import { cn } from "cn";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ThemedToken } from "shiki/core";
import { highlight } from "./highlight";

const LINE_HEIGHT = 18;
const LINES_ABOVE = 6;
/** Lines are coloured in blocks as they come near, so long files open at once. */
const BLOCK_LINES = 80;

type Props = { file: string; text: string; line: number; className?: string };

/** A whole file that scrolls, starting at one line. */
export function CodeView({ file, text, line, className }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [tokens, setTokens] = useState<ThemedToken[][] | null>(null);
  const lines = useMemo(() => text.replace(/\r/g, "").replace(/\n$/, "").split("\n"), [text]);
  const numbers = useMemo(() => lines.map((_, i) => i + 1).join("\n"), [lines]);

  useLayoutEffect(() => {
    scroller.current!.scrollTop = Math.max(0, line - 1 - LINES_ABOVE) * LINE_HEIGHT;
  }, [line, text]);

  useEffect(() => {
    let current = true;
    highlight(file, lines.join("\n")).then(
      (result) => current && setTokens(result),
      // Plain text is still readable.
      (e) => console.warn(`Could not colour ${file}`, e),
    );
    return () => {
      current = false;
    };
  }, [file, lines]);

  return (
    <div
      ref={scroller}
      tabIndex={0}
      aria-label={file}
      style={{ lineHeight: `${LINE_HEIGHT}px` }}
      className={cn(
        "overflow-auto overscroll-contain bg-muted py-2 font-mono text-[11px] outline-none",
        className,
      )}
    >
      <div className="relative flex w-max min-w-full">
        <div
          className="absolute inset-x-0 bg-foreground/8"
          style={{ top: (line - 1) * LINE_HEIGHT, height: LINE_HEIGHT }}
        />
        <pre
          aria-hidden="true"
          className="sticky left-0 z-10 shrink-0 bg-muted px-3 text-right font-[inherit] text-muted-foreground/70 select-none"
        >
          {numbers}
        </pre>
        <div className="relative pr-4 select-text">
          {Array.from({ length: Math.ceil(lines.length / BLOCK_LINES) }, (_, i) => (
            <Block key={i} index={i} lines={lines} tokens={tokens} />
          ))}
        </div>
      </div>
    </div>
  );
}

type BlockProps = { index: number; lines: string[]; tokens: ThemedToken[][] | null };

const Block = memo(function Block({ index, lines, tokens }: BlockProps) {
  const element = useRef<HTMLPreElement>(null);
  const [near, setNear] = useState(false);
  const [from, to] = [index * BLOCK_LINES, (index + 1) * BLOCK_LINES];

  useEffect(() => {
    if (near) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setNear(true),
      { rootMargin: "600px" },
    );
    observer.observe(element.current!);
    return () => observer.disconnect();
  }, [near]);

  return (
    <pre ref={element} className="font-[inherit]">
      {near && tokens
        ? tokens.slice(from, to).map((line, i) => (
            <span key={i}>
              {line.map((token) => (
                <span key={token.offset} style={token.htmlStyle}>
                  {token.content}
                </span>
              ))}
              {"\n"}
            </span>
          ))
        : `${lines.slice(from, to).join("\n")}\n`}
    </pre>
  );
});
