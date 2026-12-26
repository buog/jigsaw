import { cn } from "cn";
import { useId } from "react";
import type { WirePath } from "./wire-path";

type Props = { paths: Record<string, WirePath>; active: Set<string>; faded: boolean };

/** The lines between parts, each with an arrow at the part it goes to. */
export function WireLayer({ paths, active, faded }: Props) {
  const id = useId();
  const [arrow, activeArrow] = [`${id}-arrow`, `${id}-active-arrow`];
  return (
    <svg className="pointer-events-none absolute top-0 left-0 size-px overflow-visible" aria-hidden="true">
      <Arrow id={arrow} className="fill-wire" />
      <Arrow id={activeArrow} className="fill-foreground/60" />
      {Object.entries(paths).map(([wire, { d }]) => (
        <path
          key={wire}
          d={d}
          markerEnd={`url(#${active.has(wire) ? activeArrow : arrow})`}
          className={cn(
            "fill-none stroke-wire stroke-[1.5] transition-[stroke] duration-300",
            active.has(wire) ? "stroke-foreground/60" : faded && "opacity-50",
          )}
        />
      ))}
    </svg>
  );
}

// One per colour: WebKit cannot give an arrow the colour of its line.
function Arrow({ id, className }: { id: string; className: string }) {
  return (
    <marker
      id={id}
      viewBox="0 0 8 8"
      refX="7.5"
      refY="4"
      markerWidth="8"
      markerHeight="8"
      markerUnits="userSpaceOnUse"
      orient="auto"
    >
      <path d="M1 0.5 7.5 4 1 7.5Z" className={className} />
    </marker>
  );
}
