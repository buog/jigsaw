import { cn } from "cn";
import type { ComponentProps, ComponentType } from "react";
import { keysHere } from "@/lib/platform";
import { Button } from "./ui/button";

type Props = Omit<ComponentProps<typeof Button>, "children" | "aria-label" | "size"> & {
  icon: ComponentType<{ className?: string }>;
  /** Read aloud, and shown on hover. */
  label: string;
  /** As on a Mac. Other computers get their own. */
  shortcut?: string;
  filled?: boolean;
};

/**
 * A button that is only an icon. All of them share one size.
 * Chevrons move between places, a magnifier looks inside a part or finds something, a double chevron tucks a panel away.
 * Extra props reach the button, so it can be a menu trigger.
 */
export function IconButton({ icon: Icon, label, shortcut, filled, className, ...props }: Props) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={label}
      title={shortcut ? `${label} (${keysHere(shortcut)})` : label}
      {...props}
      // Seen on every surface, light and dark.
      className={cn("hover:bg-foreground/10 dark:hover:bg-foreground/10", className)}
    >
      <Icon className={cn("size-4", filled && "fill-current")} />
    </Button>
  );
}
