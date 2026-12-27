import type { Fact } from "@shared/databases";
import { BrandedText } from "@/features/brands/BrandedText";

/** Short facts, one below the other. A long one wraps, so nothing is hidden. */
export const Facts = ({ facts }: { facts: Fact[] }) => (
  <dl className="space-y-1.5 select-text">
    {facts.map(({ label, value }) => (
      <div key={label} className="flex gap-3">
        <dt className="shrink-0 text-muted-foreground">{label}</dt>
        <dd className="min-w-0 flex-1 text-right wrap-break-word">
          <BrandedText text={value} />
        </dd>
      </div>
    ))}
  </dl>
);
