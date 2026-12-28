import type { Difference } from "@shared/explanation";

/** How something was, and how it is now. A new part has no before, so it needs no "Now" either. */
export function DifferenceLines({ difference: { before, now, isNew } }: { difference: Difference }) {
  if (isNew) return <span className="block text-[12px] leading-4">{now}</span>;
  return (
    <span className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-[12px] leading-4">
      {before && (
        <>
          <span className="text-muted-foreground">Before</span>
          <span className="text-muted-foreground">{before}</span>
        </>
      )}
      <span className="text-good">Now</span>
      <span>{now}</span>
    </span>
  );
}
