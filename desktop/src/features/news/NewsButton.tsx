import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChangeIcon } from "./ChangeIcon";
import type { ProjectNews } from "./useNews";

type Props = { news: ProjectNews; onShow(): void };

/** Tells from any board of the project that something was merged, and that the drawing is catching up. */
export function NewsButton({ news: { untold, updating }, onShow }: Props) {
  return (
    <div role="status" className="flex shrink-0 items-center gap-2">
      {updating && (
        <span className="flex items-center gap-1.5 text-[12px] text-muted-foreground">
          <LoaderCircle className="size-3.5 animate-spin" />
          Updating
        </span>
      )}
      {untold > 0 && (
        <Button size="xs" variant="secondary" onClick={onShow}>
          <ChangeIcon />
          {untold === 1 ? "1 new change" : `${untold} new changes`}
        </Button>
      )}
    </div>
  );
}
