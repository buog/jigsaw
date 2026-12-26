import { cn } from "cn";
import { IconButton } from "@/components/IconButton";
import { Menu } from "@/components/Menu";
import { MenuItem } from "@/components/MenuItem";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { drawingsIn, nameOf, overallState } from "./drawing";
import { DrawingItem, LOOKS } from "./DrawingItem";
import { useDrawings } from "./useDrawings";

/** One icon for the drawings of the project on screen that are not in the popup. Its menu names them. */
export function DrawingMenu({ boardId }: { boardId: string | null }) {
  const { all, shown, dismiss } = useDrawings();
  const waiting = drawingsIn(all, boardId).filter((d) => d !== shown);
  if (!waiting.length) return null;

  const { icon, tone, spin, says } = LOOKS[overallState(waiting)];
  const over = waiting.filter((d) => d.state !== "working");
  return (
    <>
      <Menu
        trigger={
          <IconButton
            icon={icon}
            label={`${says}: ${waiting.map(nameOf).join(", ")}`}
            className={cn(tone, spin && "[&_svg]:animate-spin")}
          />
        }
      >
        {waiting.map((drawing) => (
          <DrawingItem key={drawing.place.id} drawing={drawing} />
        ))}
        {over.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <MenuItem
              className="text-muted-foreground"
              onSelect={() => over.forEach((d) => dismiss(d.place.id))}
            >
              Clear
            </MenuItem>
          </>
        )}
      </Menu>
      <span role="status" className="sr-only">
        {over.map((d) => `${nameOf(d)}: ${LOOKS[d.state].says}`).join(". ")}
      </span>
    </>
  );
}
