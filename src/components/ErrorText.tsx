import { cn } from "cn";
import type { ReactNode } from "react";

/** Says what went wrong, and is read aloud when it appears. */
export const ErrorText = ({ className, children }: { className?: string; children: ReactNode }) => (
  <p role="alert" className={cn("text-destructive", className)}>
    {children}
  </p>
);
