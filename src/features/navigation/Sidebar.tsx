import type { ReactNode } from "react";
import { ProjectMenu } from "../projects/ProjectMenu";

export const SIDEBAR_WIDTH = 256;

type Props = {
  boardId: string;
  project: string;
  /** What this project has to browse. */
  children?: ReactNode;
};

/** Getting around: which project, and what there is to see in it. Details and chat are on the other side. */
export function Sidebar({ boardId, project, children }: Props) {
  return (
    <aside style={{ width: SIDEBAR_WIDTH }} className="flex shrink-0 flex-col border-r bg-card">
      {/* Room for the window's own buttons. */}
      <div data-tauri-drag-region className="h-11 shrink-0" />
      <div className="px-2 pb-1.5">
        <ProjectMenu wide boardId={boardId} name={project} />
      </div>
      {children}
    </aside>
  );
}
