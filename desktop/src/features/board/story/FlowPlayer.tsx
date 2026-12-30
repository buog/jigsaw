import { cn } from "cn";
import { Pause, Play, X } from "lucide-react";
import type { Flow } from "@shared/board";
import type { Version } from "@shared/explanation";
import { IconButton } from "@/components/IconButton";
import { Pager } from "@/components/Pager";
import { Tabs } from "@/components/Tabs";

/** How much of the board's bottom edge the player covers. */
export const PLAYER_ROOM = 132;

type Props = {
  /** What the chat covers at the bottom. The player floats above it. */
  roomBelow: number;
  flow: Flow;
  step: number;
  playing: boolean;
  /** Set for a flow that is told as it was before a change and as it is now. */
  version?: Version;
  onVersion(version: Version): void;
  onTogglePlay(): void;
  onStep(step: number): void;
  onClose(): void;
};

const VERSIONS: { id: Version; name: string }[] = [
  { id: "before", name: "Before" },
  { id: "now", name: "Now" },
];

/** Floats at the bottom of the board while a flow is told: the step on screen, and the controls. */
export function FlowPlayer(props: Props) {
  const { roomBelow, flow, step, playing, version, onVersion, onTogglePlay, onStep, onClose } = props;
  const current = flow.steps[step];
  return (
    <section
      aria-label={flow.title}
      style={{ bottom: roomBelow }}
      className="absolute left-1/2 w-[460px] max-w-[calc(100%-32px)] -translate-x-1/2 rounded-xl border bg-card shadow-md"
    >
      {/* Always two lines of text, so the controls stay put from step to step. */}
      <div className="px-3.5 pt-3">
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate font-medium">{current?.title}</p>
          <IconButton className="-my-1 -mr-1.5" icon={X} label="Close" shortcut="Esc" onClick={onClose} />
        </div>
        <p className="line-clamp-2 h-[2lh] text-[12px] text-muted-foreground" title={current?.text}>
          {current?.text}
        </p>
      </div>
      <div className="flex items-center gap-1 p-2">
        <IconButton
          filled
          icon={playing ? Pause : Play}
          label={playing ? "Pause" : "Play"}
          shortcut="Space"
          onClick={onTogglePlay}
        />
        <ol className="mx-1.5 flex min-w-0 flex-1 gap-1">
          {flow.steps.map(({ title }, i) => (
            <li key={i} className="flex-1">
              <button
                type="button"
                title={title}
                aria-label={`Step ${i + 1}: ${title}`}
                aria-current={i === step ? "step" : undefined}
                className="group block w-full rounded-sm py-2 outline-none focus-visible:ring-1 focus-visible:ring-ring"
                onClick={() => onStep(i)}
              >
                <span
                  className={cn(
                    "block h-1 rounded-full",
                    i === step && "bg-foreground",
                    i < step && "bg-muted-foreground/60",
                    i > step && "bg-border group-hover:bg-muted-foreground/40",
                  )}
                />
              </button>
            </li>
          ))}
        </ol>
        {version && (
          <Tabs label="Before or after the change" tabs={VERSIONS} current={version} onSelect={onVersion} />
        )}
        <Pager
          arrowKeys
          unit="step"
          index={step}
          count={flow.steps.length}
          label={flow.title}
          onChange={onStep}
        />
      </div>
    </section>
  );
}
