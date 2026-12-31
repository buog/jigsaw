import type { Difference } from "@shared/explanation";
import { VersionTag } from "./VersionTag";

/** How something was, and how it is now. A new part has no before, so it needs no "Now" either. */
export function DifferenceLines({ difference: { before, now, isNew } }: { difference: Difference }) {
  if (isNew) return <span className="block text-[12px] leading-4">{now}</span>;
  return (
    <span className="grid grid-cols-[auto_1fr] gap-x-2 items-start gap-y-1 text-[12px] leading-4">
      {before && (
        <>
          <VersionTag className="justify-self-start" />
          <span className="text-muted-foreground">{before}</span>
        </>
      )}
      <VersionTag now className="justify-self-start" />
      <span>{now}</span>
    </span>
  );
}
