import { Fragment, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ProjectMenu } from "@/features/projects/ProjectMenu";
import type { Crumb } from "./path";

type Props = {
  boardId: string;
  crumbs: Crumb[];
  /** Right after the project, where it stays put however long the way gets. */
  children?: ReactNode;
};

/** The way here, such as dark, then Dashboard / Database. Each earlier board goes back to it. The arrow by the project switches. */
export function Breadcrumb({ boardId, crumbs, children }: Props) {
  const last = crumbs.length - 1;
  return (
    <nav aria-label="Where you are" className="flex min-w-0 items-center">
      {last === 0 && (
        <>
          <ProjectMenu boardId={boardId} name={crumbs[0].label} />
          {children}
        </>
      )}
      {last > 0 &&
        crumbs.map(({ label, onSelect }, i) => (
          <Fragment key={i}>
            {i > 1 && (
              <span aria-hidden="true" className="px-0.5 text-[15px] text-muted-foreground/50">
                /
              </span>
            )}
            {i < last ? (
              <Button
                variant="ghost"
                size="sm"
                className="min-w-8 shrink px-2 text-[15px] font-normal text-muted-foreground"
                onClick={onSelect}
              >
                <span className="-ml-1 truncate pl-1">{label}</span>
              </Button>
            ) : (
              <span aria-current="page" className="truncate px-2 text-[15px] font-semibold">
                {label}
              </span>
            )}
            {i === 0 && (
              <>
                <ProjectMenu boardId={boardId} />
                {children}
              </>
            )}
          </Fragment>
        ))}
    </nav>
  );
}
