import { cn } from "cn";
import { CircleAlert, LoaderCircle, type LucideIcon } from "lucide-react";
import { MenuItem } from "@/components/MenuItem";
import { SpinnerOrStop } from "@/components/SpinnerOrStop";
import { elapsedSince, nameOf, type Drawing } from "./drawing";

export const LOOKS: Record<
  Drawing["state"],
  { icon: LucideIcon; tone: string; spin?: boolean; says: string }
> = {
  working: { icon: LoaderCircle, tone: "text-muted-foreground", spin: true, says: "Drawing" },
  failed: { icon: CircleAlert, tone: "text-bad hover:text-bad", says: "Could not draw" },
};

type Props = {
  drawing: Drawing;
  /** Whether choosing it stops it. */
  stops?: boolean;
  onSelect(): void;
};

/** A drawing in a menu. */
export function DrawingItem({ drawing, stops, onSelect }: Props) {
  const { icon: Icon, tone, spin, says } = LOOKS[drawing.state];
  return (
    <MenuItem
      className="group/stop"
      title={stops ? `Stop drawing ${nameOf(drawing)}` : says}
      onSelect={onSelect}
    >
      {stops ? (
        <SpinnerOrStop className="size-3.5" />
      ) : (
        <Icon className={cn("size-3.5", tone, spin && "animate-spin")} />
      )}
      <span className="truncate">{nameOf(drawing)}</span>
      {drawing.state === "working" && (
        <span className="ml-auto pl-4 text-[12px] text-muted-foreground tabular-nums">
          {elapsedSince(drawing.startedAt)}
        </span>
      )}
    </MenuItem>
  );
}
