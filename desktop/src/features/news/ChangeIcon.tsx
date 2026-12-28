import { cn } from "cn";
import { GitCommitHorizontal } from "lucide-react";

/** Stands for a change, wherever one is shown. */
export const ChangeIcon = ({ className }: { className?: string }) => (
  <GitCommitHorizontal
    aria-hidden="true"
    className={cn("size-3.5 shrink-0 text-muted-foreground", className)}
  />
);
