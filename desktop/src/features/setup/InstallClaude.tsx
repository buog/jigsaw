import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { useTask } from "./useTask";

/** `downloaded` is known while an install is going on, also one started before the window was reloaded. */
export function InstallClaude({ downloaded, onDone }: { downloaded?: number; onDone(): Promise<void> }) {
  const install = useTask(() => call("installClaude", {}).then(onDone));
  if (!install.busy && downloaded === undefined)
    return (
      <>
        <Button className="w-full" onClick={install.run}>
          {install.problem ? "Try again" : "Install"}
        </Button>
        {install.problem && <ErrorText className="mt-2 text-[12px]">{install.problem}</ErrorText>}
      </>
    );
  const megabytes = Math.round((downloaded ?? 0) / 1e6);
  return (
    <>
      <div className="h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/3 animate-slide rounded-full bg-foreground motion-reduce:w-full motion-reduce:animate-none" />
      </div>
      <div className="mt-2 flex items-center justify-between gap-3 text-[12px] text-muted-foreground">
        <span className="tabular-nums">
          {megabytes ? `Installing. ${megabytes} MB downloaded.` : "Starting the download."}
        </span>
        {/* Always there, in case the download got stuck. */}
        <Button size="xs" variant="ghost" onClick={install.run}>
          Start over
        </Button>
      </div>
    </>
  );
}
