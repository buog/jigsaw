import { cn } from "cn";

/** Says whether a text is about how something was before a change, or how it is now. */
export const VersionTag = ({ now, className }: { now?: boolean; className?: string }) => (
  <span
    className={cn(
      // As high as a line of small text, so that it moves nothing around it.
      "inline-block rounded-sm border px-1 text-[10px] leading-[13px]",
      now ? "bg-muted text-foreground" : "text-muted-foreground",
      className,
    )}
  >
    {now ? "Now" : "Before"}
  </span>
);
