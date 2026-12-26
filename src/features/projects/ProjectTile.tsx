/** Stands for a project: its first letter on a small square. */
export function ProjectTile({ name }: { name: string }) {
  const [letter = ""] = name;
  return (
    <span
      aria-hidden="true"
      className="flex size-6 shrink-0 items-center justify-center rounded-md bg-secondary text-[13px] font-medium text-muted-foreground"
    >
      {letter.toUpperCase()}
    </span>
  );
}
