/** Stands in for the menu that switches, adds and removes projects. Here the buttons above the demo choose one. */
export const ProjectMenu = ({ name }: { boardId: string; name?: string }) =>
  name ? <span className="truncate px-2 text-[15px] font-semibold">{name}</span> : null;
