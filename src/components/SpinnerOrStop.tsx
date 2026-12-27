import { cn } from "cn";
import { LoaderCircle, X } from "lucide-react";

/** Says that work goes on, until someone reaches for it to stop it. What reacts to that needs the class `group/stop`. */
export const SpinnerOrStop = ({ className }: { className?: string }) => (
  <>
    <LoaderCircle
      className={cn(
        className,
        "animate-spin group-hover/stop:hidden group-focus-visible/stop:hidden group-data-highlighted/stop:hidden",
      )}
    />
    <X
      className={cn(
        className,
        "hidden group-hover/stop:block group-focus-visible/stop:block group-data-highlighted/stop:block",
      )}
    />
  </>
);
