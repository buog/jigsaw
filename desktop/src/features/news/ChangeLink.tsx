import type { Change } from "@shared/changes";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/helper";
import { BrandLogo } from "../brands/BrandLogo";

/** As git and GitHub show a commit. */
const SHORT_SHA = 7;

type Props = { board: string; change: Change; /** Whether GitHub has it. */ online: boolean };

/** The pull request or commits of a change. Opens it on GitHub if it is there. */
export function ChangeLink({ board, change: { sha, before, pr, shas }, online }: Props) {
  const name = shas ? `${shas.length} commits` : pr ? `#${pr}` : sha.slice(0, SHORT_SHA);
  if (!online)
    return (
      <span className="shrink-0 px-1.5 font-mono text-[11px] text-muted-foreground" title="Not on GitHub yet">
        {name}
      </span>
    );
  return (
    <Button
      size="xs"
      variant="ghost"
      className="shrink-0 gap-1 px-1.5 font-mono text-[11px] text-muted-foreground hover:bg-foreground/10 hover:text-foreground dark:hover:bg-foreground/10"
      title={`Open the ${shas ? "commits" : pr ? "pull request" : "commit"} on GitHub`}
      // Without a browser there is nowhere to go, and nothing to do about it here.
      onClick={() => void call("openChange", { board, sha, pr, since: shas && before }).catch(() => {})}
    >
      <BrandLogo brand="github" className="size-3" />
      {name}
    </Button>
  );
}
