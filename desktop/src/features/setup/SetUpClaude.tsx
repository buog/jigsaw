import type { Setup } from "@shared/settings";
import { ConnectAccount } from "./ConnectAccount";
import { InstallClaude } from "./InstallClaude";
import { Step } from "./Step";

/** For someone new: every step until the first drawing, with the one to do now opened. It makes way once Claude is ready. */
export function SetUpClaude({ setup, onChange }: { setup: Setup; onChange(): Promise<void> }) {
  const current = setup.installed ? 2 : 1;
  return (
    <div>
      <h1 className="px-4 text-[18px] font-semibold">Set up Jigsaw</h1>
      <ol className="mt-3 space-y-1">
        <Step
          number={1}
          current={current}
          name="Install Claude Code"
          note="Free from Anthropic. Jigsaw uses it to read your code. It is a large download, so it can take a few minutes."
        >
          <InstallClaude downloaded={setup.downloaded} onDone={onChange} />
        </Step>
        <Step
          number={2}
          current={current}
          name="Connect your Claude account"
          note="Use a Pro, Max, Team or Enterprise plan, or an API key from the Claude Console."
        >
          <ConnectAccount onDone={onChange} />
        </Step>
        <Step number={3} current={current} name="Choose a project to draw" note="" />
      </ol>
    </div>
  );
}
