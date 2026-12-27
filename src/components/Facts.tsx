import type { Fact } from "@shared/databases";
import { BrandLogo } from "@/features/brands/BrandLogo";
import { toTags, type Tag } from "@/features/brands/tags";

/** Short facts, one below the other, with their values as tags. Those that do not fit go on the next line. */
export const Facts = ({ facts }: { facts: Fact[] }) => (
  <dl className="space-y-1.5 select-text">
    {facts.map(({ label, value }) => (
      <div key={label} className="flex gap-3">
        <dt className="shrink-0 py-0.5 text-muted-foreground">{label}</dt>
        <dd className="flex min-w-0 flex-1 flex-wrap justify-end gap-1">
          {toTags(value).map((tag) => (
            <FactTag key={tag.text} {...tag} />
          ))}
        </dd>
      </div>
    ))}
  </dl>
);

const FactTag = ({ text, brand }: Tag) => (
  <span className="flex min-w-0 items-center gap-1.5 rounded-md bg-secondary px-1.5 py-0.5">
    {brand && <BrandLogo brand={brand} className="size-[13px]" />}
    <span className="min-w-0 wrap-break-word">{text}</span>
  </span>
);
