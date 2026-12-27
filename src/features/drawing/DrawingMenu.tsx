import { cn } from "cn";
import { IconButton } from "@/components/IconButton";
import { Menu } from "@/components/Menu";
import { MenuItem } from "@/components/MenuItem";
import { DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { drawingsIn, nameOf, overallState } from "./drawing";
import { DrawingItem, LOOKS } from "./DrawingItem";
import { useDrawings } from "./useDrawings";

/** One icon while something in the project on screen is being drawn, or failed. Its menu stops a drawing, or says what went wrong. */
export function DrawingMenu({ boardId }: { boardId: string | null }) {
  const { all, show, stop, dismiss } = useDrawings();
  const drawings = drawingsIn(all, boardId);
  if (!drawings.length) return null;

  const { icon, tone, spin, says } = LOOKS[overallState(drawings)];
  const failed = drawings.filter((d) => d.state === "failed");
  return (
    <>
      <Menu
        trigger={
          <IconButton
            icon={icon}
            label={`${says}: ${drawings.map(nameOf).join(", ")}`}
            className={cn(tone, spin && "[&_svg]:animate-spin")}
          />
        }
      >
        {drawings.map((drawing) => (
          <DrawingItem
            key={drawing.place.id}
            drawing={drawing}
            stops={drawing.state === "working"}
            onSelect={() =>
              drawing.state === "working" ? void stop(drawing.place.id) : show(drawing.place.id)
            }
          />
        ))}
        {failed.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <MenuItem
              className="text-muted-foreground"
              onSelect={() => failed.forEach((d) => dismiss(d.place.id))}
            >
              Clear
            </MenuItem>
          </>
        )}
      </Menu>
      <span role="status" className="sr-only">
        {failed.map((d) => `${nameOf(d)}: ${LOOKS[d.state].says}`).join(". ")}
      </span>
    </>
  );
}
