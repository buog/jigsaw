import type { ReactNode } from "react";

type Props = { title?: string; action?: ReactNode; children: ReactNode };

/** A titled block in a panel, with room for a small control beside the title. */
export function Section({ title, action, children }: Props) {
  return (
    <section>
      {title && (
        <div className="mb-1 flex min-h-6 items-center justify-between">
          <h3 className="text-[12px] text-muted-foreground">{title}</h3>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
