import type { Change } from "@shared/changes";
import { ListRow } from "@/components/ListRow";
import { PagedSection } from "@/components/PagedSection";
import { dayOf } from "@/lib/day";

const PER_PAGE = 4;

type Props = {
  title: string;
  changes: Change[];
  /** Points at the parts a change touched. */
  onShow(parts: string[]): void;
};

/** What was merged, newest first. */
export const ChangeList = ({ title, changes, onShow }: Props) => (
  <PagedSection title={title} items={changes} pageSize={PER_PAGE}>
    {(page) => (
      <ul className="-mx-2">
        {page.map((change) => (
          <li key={change.sha}>
            <ListRow
              className="items-baseline justify-between gap-3 disabled:hover:bg-transparent"
              disabled={!change.parts.length}
              title={change.parts.length ? "Show the parts it touched" : "It touched nothing on this board"}
              onClick={() => onShow(change.parts)}
            >
              <span className="min-w-0 wrap-break-word">{change.title}</span>
              <span className="shrink-0 text-[12px] text-muted-foreground">{dayOf(change.at)}</span>
            </ListRow>
          </li>
        ))}
      </ul>
    )}
  </PagedSection>
);
