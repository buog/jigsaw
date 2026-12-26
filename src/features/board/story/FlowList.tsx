import { useState } from "react";
import { FilterField } from "@/components/FilterField";
import { Section } from "@/components/Section";
import { FlowRows, type FlowRowsProps } from "./FlowRows";

/** With more flows than this, there is a field to find one. */
const EASY_TO_SCAN = 8;

/** Every flow of the whole board. Those of one group are with its details. */
export function FlowList(props: Omit<FlowRowsProps, "filter">) {
  const { flows } = props;
  const [typed, setTyped] = useState("");
  const filter = typed.trim().toLowerCase();
  const found = flows.some((flow) => flow.title.toLowerCase().includes(filter));
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-2 pb-4">
      {flows.length > EASY_TO_SCAN && <FilterField label="Find a flow" value={typed} onChange={setTyped} />}
      {found ? (
        <Section title="Flows">
          <FlowRows {...props} filter={filter} />
        </Section>
      ) : (
        <p className="text-muted-foreground">
          {filter ? "No flow by that name." : "This board has no flows."}
        </p>
      )}
    </div>
  );
}
