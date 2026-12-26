import { cn } from "cn";
import { Pause, Play } from "lucide-react";
import type { Flow } from "@shared/board";
import { ListRow } from "@/components/ListRow";

export type FlowRowsProps = {
  flows: Flow[];
  /** The one being told, if it is one of these. */
  told?: Flow;
  playing: boolean;
  /** `index` is its place in `flows`. */
  onStart(index: number): void;
  onTogglePlay(): void;
  /** Leaves out flows without these words in their title. */
  filter?: string;
};

/** Flows by name, each with a button to play it. */
export function FlowRows({ flows, told, playing, onStart, onTogglePlay, filter = "" }: FlowRowsProps) {
  return (
    <ul className="-mx-2">
      {flows.map((flow, index) => {
        if (!flow.title.toLowerCase().includes(filter)) return null;
        const isTold = flow === told;
        const Icon = isTold && playing ? Pause : Play;
        return (
          <li key={flow.id}>
            <ListRow
              title={flow.title}
              aria-current={isTold ? "true" : undefined}
              className={cn(isTold && "bg-accent")}
              aria-label={`${isTold && playing ? "Pause" : "Play"} ${flow.title}`}
              onClick={isTold ? onTogglePlay : () => onStart(index)}
            >
              <Icon className={cn("size-3 shrink-0 fill-current", !isTold && "text-muted-foreground")} />
              <span className={cn("min-w-0 flex-1 truncate", isTold && "font-medium")}>{flow.title}</span>
            </ListRow>
          </li>
        );
      })}
    </ul>
  );
}
