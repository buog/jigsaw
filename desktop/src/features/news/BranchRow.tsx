import { GitBranch } from "lucide-react";
import type { News } from "@shared/changes";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { UpdatingIcon } from "./UpdatingIcon";
import type { ProjectNews } from "./useNews";

const BUTTONS: Partial<Record<News["status"], string>> = { pull: "Pull", behind: "Update" };

/** The branch the board shows, and a way to get newer code if there is any. */
export function BranchRow({ news: { now, updating, catchUp } }: { news: ProjectNews }) {
  if (!now) return null;
  const button = !updating && BUTTONS[now.status];
  return (
    <div>
      <div className="flex min-h-7 items-center gap-2">
        <GitBranch className="size-3.5 shrink-0 text-muted-foreground" aria-label="Branch" />
        <span className="min-w-0 flex-1 truncate font-medium" title={now.branch}>
          {now.branch}
        </span>
        {button ? (
          <Button size="xs" variant="secondary" disabled={catchUp.busy} onClick={catchUp.run}>
            {catchUp.busy ? "Getting it" : button}
          </Button>
        ) : updating ? (
          <UpdatingIcon />
        ) : (
          now.status === "latest" && (
            <span className="shrink-0 text-[12px] text-muted-foreground">Up to date</span>
          )
        )}
      </div>
      {catchUp.problem && <ErrorText className="mt-1 text-[12px]">{catchUp.problem}</ErrorText>}
    </div>
  );
}
