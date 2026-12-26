import type { Target } from "../../navigation/history";
import type { Surrounding } from "../layout";
import { findPart } from "../model";
import { boxStyle } from "./box-style";
import { CardLabel } from "./CardLabel";
import { GroupZone } from "./GroupZone";
import { WireLayer } from "./WireLayer";
import type { WirePath } from "./wire-path";

const NO_WIRES = new Set<string>();

type Props = { surrounding: Surrounding; paths: Record<string, WirePath>; onLeave(target: Target): void };

/** The board outside this one, greyed out, with an open panel for the inside. Clicking a part or group goes to it. */
export function SurroundingBoard({ surrounding, paths, onLeave }: Props) {
  const { board, part: openPart, layout } = surrounding;
  return (
    <>
      <div className="opacity-45 has-[button:hover]:opacity-75">
        {board.groups.map((g) => (
          <GroupZone
            key={g.id}
            label={g.label}
            box={layout.groups[g.id]}
            hint={`Go to ${g.label}`}
            onClick={() => onLeave({ type: "group", id: g.id })}
          />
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
              onClick={() => onLeave({ type: "part", id: part.id })}
              style={boxStyle(layout.parts[part.id])}
              className="absolute flex items-center gap-3 rounded-lg border bg-card px-3.5 text-left outline-none hover:border-foreground"
            >
              <CardLabel part={part} />
            </button>
          ))}
      </div>
      <div
        className="absolute rounded-2xl border bg-background px-7 pt-3 text-[13px] font-medium whitespace-nowrap"
        style={boxStyle(layout.parts[openPart])}
      >
        {findPart(board, openPart)?.name}
      </div>
    </>
  );
}
