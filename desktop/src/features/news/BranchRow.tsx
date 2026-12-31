import { GitBranch } from "lucide-react";
import { isFolder } from "@shared/board-id";
import type { News } from "@shared/changes";
import { ErrorText } from "@/components/ErrorText";
import { Button } from "@/components/ui/button";
import { BranchMenu } from "./BranchMenu";
import { UpdatingIcon } from "./UpdatingIcon";
import { useBranches } from "./useBranches";
import type { ProjectNews } from "./useNews";

const BUTTONS: Partial<Record<News["status"], string>> = { pull: "Pull", behind: "Update" };

/** The branch the board shows, with a way to another one in a person's own folder, and to newer code if there is any. */
export function BranchRow({ boardId, news }: { boardId: string; news: ProjectNews }) {
  const { now, updating, catchUp, lookAgain } = news;
  const { branches, switching, problem, look, switchTo } = useBranches(boardId, lookAgain);
  if (!now) return null;
  const button = !updating && BUTTONS[now.status];
  const wrong = problem || catchUp.problem;
  return (
    <div>
      <div className="flex min-h-7 items-center gap-2">
        <GitBranch className="size-3.5 shrink-0 text-muted-foreground" aria-label="Branch" />
        <div className="flex min-w-0 flex-1">
          {isFolder(boardId) ? (
            <BranchMenu
              branch={now.branch}
              branches={branches}
              switching={switching || catchUp.busy}
              onOpen={look}
              onSwitch={switchTo}
            />
          ) : (
            <span className="truncate font-medium" title={now.branch}>
              {now.branch}
            </span>
          )}
        </div>
        {switching ? (
          <span className="shrink-0 text-[12px] text-muted-foreground">Switching</span>
        ) : button ? (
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
      {wrong && <ErrorText className="mt-1 text-[12px]">{wrong}</ErrorText>}
    </div>
  );
}
