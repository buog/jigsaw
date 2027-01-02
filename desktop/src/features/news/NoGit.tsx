import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import type { ProjectNews } from "./useNews";

/** Says why there are no changes to list, with a way to get them from now on. */
export function NoGit({ startGit }: { startGit: ProjectNews["startGit"] }) {
  return (
    <div className="space-y-3">
      <p className="font-medium">This folder does not use git yet</p>
      <p className="text-muted-foreground">
        Git keeps the history of your code. Jigsaw needs it to show what changed and to keep this board up to
        date.
      </p>
      <Button size="sm" variant="outline" disabled={startGit.busy} onClick={startGit.run}>
        {startGit.busy ? "Starting" : "Start using git"}
      </Button>
      {startGit.problem && <ErrorText className="text-[12px]">{startGit.problem}</ErrorText>}
      <p className="text-[12px] text-muted-foreground">
        This saves a first version of your files with git, on this computer only. Files that look like secrets
        are left out.
      </p>
    </div>
  );
}
