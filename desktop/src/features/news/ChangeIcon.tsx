import { cn } from "cn";
import { Diff } from "lucide-react";

/** Stands for a change, wherever one is shown. Not a commit, since a change can be several. */
export const ChangeIcon = ({ className }: { className?: string }) => (
  <Diff aria-hidden="true" className={cn("size-3.5 shrink-0 text-muted-foreground", className)} />
);
