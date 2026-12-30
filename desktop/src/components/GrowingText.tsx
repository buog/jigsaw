import { cn } from "cn";
import type { ComponentProps } from "react";

const FIELD = "bg-transparent px-3.5 text-[14px] leading-5 outline-none select-text";

/** A hint stays on one line, so the box does not change its height at the first letter. */
const ONE_LINE_HINT =
  "placeholder:overflow-hidden placeholder:text-ellipsis placeholder:whitespace-nowrap placeholder:text-muted-foreground";

/** A place to type that grows with the text, up to a point. */
export const GrowingText = ({ value, ...props }: ComponentProps<"textarea"> & { value: string }) => (
  // The space above and below stays put while the text scrolls. As a label, it can be clicked too.
  <label className="block cursor-text pt-3 pb-1">
    <span className="relative block">
      {/* The same text, unseen, gives the box its height. Older Macs cannot size a text box by its text. */}
      <span
        aria-hidden
        className={cn(FIELD, "invisible block max-h-40 overflow-hidden wrap-break-word whitespace-pre-wrap")}
      >
        {/* Without something after it, a new line at the end would not count. */}
        {value}{" "}
      </span>
      <textarea
        rows={1}
        value={value}
        className={cn(FIELD, ONE_LINE_HINT, "absolute inset-0 size-full resize-none")}
        {...props}
      />
    </span>
  </label>
);
