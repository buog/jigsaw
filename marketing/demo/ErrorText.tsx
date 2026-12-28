import { cn } from "cn";
import type { ReactNode } from "react";
import { GetApp } from "./GetApp";
import { ASK_IN_APP, NEEDS_APP } from "./needs-app";

/** Stands in for the app's red text, which is only right when something went wrong. */
export const ErrorText = ({ className, children }: { className?: string; children: ReactNode }) =>
  children === NEEDS_APP || children === ASK_IN_APP ? (
    <GetApp>{children}</GetApp>
  ) : (
    <p role="alert" className={cn("text-destructive", className)}>
      {children}
    </p>
  );
