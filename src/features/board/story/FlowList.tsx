import { cn } from "cn";
import { Pause, Play } from "lucide-react";
import { useState } from "react";
import type { Flow } from "@shared/board";
import { FilterField } from "@/components/FilterField";
import { ListRow } from "@/components/ListRow";
import { Section } from "@/components/Section";

/** With more flows than this, there is a field to find one. */
const EASY_TO_SCAN = 8;

/** Flows that belong together: those of one group, or of the whole board (no group). */
export type FlowSet = { group: string | null; title: string; flows: Flow[] };
/** The flow being told. */
export type Telling = { group: string | null; flow: number; playing: boolean };

type Props = {
  sets: FlowSet[];
  telling: Telling | null;
  onStart(group: string | null, flow: number): void;
  onTogglePlay(): void;
};

/** Every flow by name. The steps of the one being told are in the player on the board. */
export function FlowList({ sets, telling, onStart, onTogglePlay }: Props) {
  const [filter, setFilter] = useState("");
  const wanted = filter.trim().toLowerCase();
  const long = sets.some((set) => set.flows.length > EASY_TO_SCAN);
  const shown = sets.map((set) => ({
    ...set,
    // Numbered before filtering, because a flow is started by its place on the board.
    flows: set.flows
      .map((flow, index) => ({ flow, index }))
      .filter(({ flow }) => flow.title.toLowerCase().includes(wanted)),
  }));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-2 pb-4">
      {long && <FilterField label="Find a flow" value={filter} onChange={setFilter} />}
      {shown.every((set) => !set.flows.length) && (
        <p className="text-muted-foreground">
          {wanted ? "No flow by that name." : "This board has no flows."}
        </p>
      )}
      {shown.map(({ group, title, flows }) => {
        if (!flows.length) return null;
        return (
          <Section key={group} title={title}>
            <ul className="-mx-2">
              {flows.map(({ flow, index }) => {
                const told = telling?.group === group && telling.flow === index ? telling : null;
                return (
                  <li key={flow.id}>
                    <FlowRow
                      flow={flow}
                      told={told}
                      onClick={told ? onTogglePlay : () => onStart(group, index)}
                    />
                  </li>
                );
              })}
            </ul>
          </Section>
        );
      })}
    </div>
  );
}

type RowProps = { flow: Flow; told: Telling | null; onClick(): void };

function FlowRow({ flow, told, onClick }: RowProps) {
  const Icon = told?.playing ? Pause : Play;
  return (
    <ListRow
      title={flow.title}
      aria-current={told ? "true" : undefined}
      className={cn(told && "bg-accent")}
      aria-label={`${told?.playing ? "Pause" : "Play"} ${flow.title}`}
      onClick={onClick}
    >
      <Icon className={cn("size-3 shrink-0 fill-current", !told && "text-muted-foreground")} />
      <span className={cn("min-w-0 flex-1 truncate", told && "font-medium")}>{flow.title}</span>
    </ListRow>
  );
}
