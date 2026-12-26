import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "./ui/button";

type Props = Omit<ComponentProps<typeof Button>, "children" | "aria-label" | "size"> & {
  icon: LucideIcon;
  /** Read aloud, and shown on hover. */
  label: string;
  shortcut?: string;
  filled?: boolean;
};

/**
 * A button that is only an icon. All of them share one size.
 * Chevrons move between places, a magnifier looks inside a part, a double chevron tucks a panel away.
 * Extra props reach the button, so it can be a menu trigger.
 */
export function IconButton({ icon: Icon, label, shortcut, filled, ...props }: Props) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      {...props}
    >
      <Icon className={cn("size-3.5", filled && "fill-current")} />
    </Button>
  );
}
