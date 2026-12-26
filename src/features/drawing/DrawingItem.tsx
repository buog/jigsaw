import { cn } from "cn";
import { Check, CircleAlert, LoaderCircle, type LucideIcon } from "lucide-react";
import { MenuItem } from "@/components/MenuItem";
import { elapsedSince, nameOf, type Drawing } from "./drawing";
import { useDrawings } from "./useDrawings";

export const LOOKS: Record<
  Drawing["state"],
  { icon: LucideIcon; tone: string; spin?: boolean; says: string }
> = {
  working: { icon: LoaderCircle, tone: "text-signal hover:text-signal", spin: true, says: "Drawing" },
  ready: { icon: Check, tone: "text-good hover:text-good", says: "Ready to open" },
  failed: { icon: CircleAlert, tone: "text-bad hover:text-bad", says: "Could not draw" },
};

/** A drawing in a menu. Choosing it opens the board, or shows how it is going. */
export function DrawingItem({ drawing }: { drawing: Drawing }) {
  const { open, show } = useDrawings();
  const { icon: Icon, tone, spin, says } = LOOKS[drawing.state];
  return (
    <MenuItem
      title={says}
      onSelect={() => (drawing.state === "ready" ? void open(drawing.place) : show(drawing.place.id))}
    >
      <Icon className={cn("size-3.5", tone, spin && "animate-spin")} />
      <span className="truncate">{nameOf(drawing)}</span>
      {drawing.state === "working" && (
        <span className="ml-auto pl-4 text-[12px] text-muted-foreground tabular-nums">
          {elapsedSince(drawing.startedAt)}
        </span>
      )}
    </MenuItem>
  );
}
