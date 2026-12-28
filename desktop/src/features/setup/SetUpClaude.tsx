import { cn } from "cn";
import { Check } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Setup } from "@shared/settings";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { KeyField } from "../settings/KeyField";
import { useApiKey } from "../settings/useApiKey";
import { useSettings } from "../settings/useSettings";
import { useTask } from "./useTask";

/** For someone new: gets Claude Code onto the Mac and signed in. It makes way once both are done. */
export function SetUpClaude({ setup }: { setup: Setup }) {
  const install = useTask(() => call("installClaude", {}));
  // It can be seen on the Mac a moment before the installer is through.
  const installed = setup.installed && !install.busy;
  return (
    <div>
      <h1 className="text-[18px] font-semibold">Set up Claude</h1>
      <p className="mt-1 text-muted-foreground">Jigsaw uses Claude Code to read and draw your code.</p>
      <ol className="mt-4 divide-y rounded-xl border bg-card">
        <Step
          number={1}
          title="Install Claude Code"
          note={install.busy ? "This can take a few minutes." : "Free, from Anthropic"}
          done={installed}
          problem={install.problem}
          action={
            <Button size="sm" disabled={install.busy} onClick={install.run}>
              {install.busy ? "Installing" : "Install"}
            </Button>
          }
        />
        <SignIn waiting={!installed} />
      </ol>
    </div>
  );
}

function SignIn({ waiting }: { waiting: boolean }) {
  const { change } = useSettings();
  const [withKey, setWithKey] = useState(false);
  const key = useApiKey();
  const signIn = useTask(async () => {
    change({ runOn: "login" });
    await call("signIn", {});
  });
  const browser = signIn.busy ? "Finish in your browser." : "Needs a paid Claude plan or an API key";
  return (
    <Step
      number={2}
      title={withKey ? "Add your API key" : "Sign in to Claude"}
      note={withKey ? "You can make one in the Claude Console." : browser}
      waiting={waiting}
      problem={withKey ? key.problem : signIn.problem}
      action={
        !withKey && (
          // Stays usable while waiting, in case the browser was closed.
          <Button size="sm" disabled={waiting} onClick={signIn.run}>
            {signIn.busy ? "Open again" : "Sign in"}
          </Button>
        )
      }
    >
      {withKey && (
        <div className="mt-3">
          <KeyField
            saving={key.saving}
            onSave={(text) => void key.save(text).then((saved) => saved && change({ runOn: "key" }))}
          />
        </div>
      )}
      {!waiting && (
        <Button
          variant="link"
          size="xs"
          className="mt-1.5 px-0 text-muted-foreground"
          onClick={() => setWithKey(!withKey)}
        >
          {withKey ? "Sign in instead" : "Use an API key instead"}
        </Button>
      )}
    </Step>
  );
}

type StepProps = {
  number: number;
  title: string;
  note: string;
  done?: boolean;
  /** Its turn has not come. */
  waiting?: boolean;
  problem: string;
  action: ReactNode;
  children?: ReactNode;
};

const Step = ({ number, title, note, done, waiting, problem, action, children }: StepProps) => (
  <li className={cn("flex gap-3 p-4", waiting && "opacity-50")}>
    <span
      className={cn(
        "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[12px] font-medium",
        done && "bg-good text-white",
      )}
    >
      {done ? <Check className="size-3.5" aria-label="Done" /> : number}
    </span>
    <div className="min-w-0 flex-1">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-medium">{title}</div>
          {!done && <p className="text-[12px] text-muted-foreground">{note}</p>}
        </div>
        {!done && action}
      </div>
      {children}
      {problem && !done && <ErrorText className="mt-2 text-[12px]">{problem}</ErrorText>}
    </div>
  </li>
);
