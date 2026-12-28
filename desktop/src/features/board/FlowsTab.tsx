import type { Part } from "@shared/board";
import { Section } from "@/components/Section";
import { FlowRows } from "./story/FlowRows";
import type { BoardControls } from "./useBoardControls";

/** The flows to play: those through the open part, or else all of the board. */
export function FlowsTab({ part, controls }: { part: Part | null; controls: BoardControls }) {
  const { state, told, partFlows, flows } = controls;
  const shown = part ? partFlows : flows;
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
      <Section title={part ? `Through ${part.name}` : "Pick one to play"}>
        {shown.length ? (
          <FlowRows
            flows={shown}
            told={!part || state.within ? told : undefined}
            playing={state.playing}
            onStart={(flow) => (part ? controls.startPartFlow(part.id, flow) : controls.startFlow(flow))}
            onTogglePlay={controls.togglePlay}
          />
        ) : (
          <p className="text-muted-foreground">No flow goes through this part.</p>
        )}
      </Section>
    </div>
  );
}
