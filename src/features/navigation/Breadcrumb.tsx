import { ChevronRight } from "lucide-react";
import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import { ProjectMenu } from "../projects/ProjectMenu";
import type { Crumb } from "./path";

/** The way here, such as dark > Dashboard > Database. Each earlier board goes back to it. */
export function Breadcrumb({ boardId, crumbs }: { boardId: string; crumbs: Crumb[] }) {
  const last = crumbs.length - 1;
  return (
    <nav aria-label="Where you are" className="ml-1.5 flex min-w-0 items-center">
      <ProjectMenu boardId={boardId} name={last === 0 ? crumbs[0].label : undefined} />
      {last > 0 &&
        crumbs.map(({ label, onSelect }, i) => (
          <Fragment key={i}>
            {i > 0 && (
              <ChevronRight aria-hidden="true" className="size-3 shrink-0 text-muted-foreground/60" />
            )}
            {i < last ? (
              <Button
                variant="ghost"
                size="xs"
                title={label}
                className="min-w-8 shrink text-[13px] font-normal text-muted-foreground"
                onClick={onSelect}
              >
                <span className="truncate">{label}</span>
              </Button>
            ) : (
              <span aria-current="page" title={label} className="truncate px-2 font-medium">
                {label}
              </span>
            )}
          </Fragment>
        ))}
    </nav>
  );
}
