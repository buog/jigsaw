import { basicsOf } from "@shared/basics";
import { Facts } from "@/components/Facts";
import { Section } from "@/components/Section";
import { PartIcon, PartKindLabel } from "../board/PartIcon";
import { pathOf, type FoundPart } from "./find-parts";

/** Enough to tell whether it is the right part. The panel has the rest. */
export function PartPreview({ found }: { found: FoundPart }) {
  const { part } = found;
  const basics = basicsOf(part);
  const lines = part.columns?.map(({ name, type }) => ({ label: name, value: type })) ?? part.rows;
  return (
    <div className="mr-3 mb-3 hidden w-[340px] shrink-0 space-y-4 overflow-y-auto rounded-xl border bg-background p-4 md:block">
      <div className="space-y-2">
        <PartIcon part={part} className="size-6" />
        <h2 className="text-[16px] font-semibold wrap-break-word">{part.name}</h2>
        <p className="text-[12px] text-muted-foreground">in {pathOf(found)}</p>
        {!part.columns && <PartKindLabel part={part} />}
        {part.what && <p>{part.what}</p>}
      </div>
      {basics.length > 0 && (
        <Section title="Basics">
          <Facts facts={basics} />
        </Section>
      )}
      {!!part.how?.length && (
        <Section title="How it works">
          <ol className="space-y-1.5">
            {part.how.map(({ text }, i) => (
              <li key={text} className="flex gap-2">
                <span className="w-3 shrink-0 text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="min-w-0">{text}</span>
              </li>
            ))}
          </ol>
        </Section>
      )}
      {lines.length > 0 && (
        <Section title={part.columns ? "Columns" : (part.rowsTitle ?? "Contains")}>
          <ul className="space-y-1 font-mono text-[11px]">
            {lines.map(({ label, value }) => (
              <li key={`${label} ${value}`} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">{label}</span>
                {value && <span className="max-w-1/2 shrink-0 truncate text-muted-foreground">{value}</span>}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
