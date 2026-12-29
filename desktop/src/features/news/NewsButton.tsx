import { Button } from "@/components/ui/button";
import { UpdatingIcon } from "./UpdatingIcon";
import type { ProjectNews } from "./useNews";

type Props = { news: ProjectNews; onShow(): void };

/** Tells from any board of the project that something was merged, and that the drawing is catching up. */
export function NewsButton({ news: { untold, updating }, onShow }: Props) {
  return (
    <div role="status" className="flex shrink-0 items-center gap-2">
      {updating && <UpdatingIcon />}
      {untold > 0 && (
        <Button size="xs" variant="secondary" onClick={onShow}>
          {untold === 1 ? "1 new change" : `${untold} new changes`}
        </Button>
      )}
    </div>
  );
}
