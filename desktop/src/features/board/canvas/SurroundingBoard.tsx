import type { Surrounding } from "../layout";
import { findPart } from "../model";
import { boxStyle } from "./box-style";
import { cn } from "cn";
import { TableCardBody } from "./TableCard";
import { PartIcon } from "../PartIcon";
import { CardLabel } from "./CardLabel";
import { GroupZone } from "./GroupZone";
import { WireLayer } from "./WireLayer";
import type { WirePath } from "./wire-path";

const NO_WIRES = new Set<string>();

type Props = {
  surrounding: Surrounding;
  paths: Record<string, WirePath>;
  /** What to call the open panel, if not by the name of its part. */
  title?: string;
  onLeave(partId: string): void;
};

/** The board outside this one, greyed out, with an open panel for the inside. Clicking a part goes to it. */
export function SurroundingBoard({ surrounding, paths, title, onLeave }: Props) {
  const { board, part: openPart, layout } = surrounding;
  const open = findPart(board, openPart);
  return (
    <>
      <div className="opacity-45 has-[button:hover]:opacity-75">
        {board.groups.map((g) => (
          <GroupZone key={g.id} label={g.label} box={layout.groups[g.id]} />
        ))}
        <WireLayer paths={paths} active={NO_WIRES} faded={false} />
        {board.parts
          .filter((part) => part.id !== openPart)
          .map((part) => (
            <button
              key={part.id}
              type="button"
              tabIndex={-1}
              title={`Go to ${part.name}`}
              onClick={() => onLeave(part.id)}
              style={boxStyle(layout.parts[part.id])}
              className={cn(
                "absolute rounded-lg border bg-card text-left outline-none hover:border-foreground",
                part.lines ? "block" : "flex items-center gap-3 px-3.5",
              )}
            >
              {part.lines ? <TableCardBody part={part} /> : <CardLabel part={part} />}
            </button>
          ))}
      </div>
      <div
        data-open-panel
        className="absolute flex items-start gap-1.5 rounded-2xl border bg-background px-7 pt-3 text-[13px] font-medium whitespace-nowrap"
        style={boxStyle(layout.parts[openPart])}
      >
        {open && <PartIcon part={open} className="mt-0.5" />}
        {title ?? open?.name}
      </div>
    </>
  );
}
