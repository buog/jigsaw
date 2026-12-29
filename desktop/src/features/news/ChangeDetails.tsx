import { LoaderCircle } from "lucide-react";
import type { Board, Part } from "@shared/board";
import { ErrorText } from "@/components/ErrorText";
import { ListRow } from "@/components/ListRow";
import { PartIcon } from "../board/PartIcon";
import { NewPartLabel } from "./NewPartLabel";
import type { Comparison } from "./useComparison";

type Props = { board: Board; touched: string[]; comparison: Comparison };

/** Every part a change touched, those that work differently first. Clicking one shows what changed in it. */
export function ChangeDetails({ board, touched, comparison }: Props) {
  const { differences, busy, problem, read } = comparison;
  const differing = differences.flatMap(({ part }) => board.parts.find(({ id }) => id === part) ?? []);
  const others = board.parts.filter((part) => touched.includes(part.id) && !differing.includes(part));
  const row = (part: Part) => (
    <li key={part.id}>
      <ListRow
        className="gap-2 py-1 hover:bg-foreground/10"
        title="See what changed"
        onClick={() => read(part.id)}
      >
        <PartIcon part={part} className="size-3.5" />
        <span className="min-w-0 truncate">{part.name}</span>
        {differences.some((one) => one.part === part.id && one.isNew) && <NewPartLabel />}
      </ListRow>
    </li>
  );
  return (
    <div className="space-y-2 pt-1 pb-3 text-[12px]" aria-live="polite">
      {busy && (
        <p className="flex items-center gap-1.5 px-2 text-muted-foreground">
          <LoaderCircle className="size-3.5 animate-spin" />
          Working out what is different
        </p>
      )}
      {problem && <ErrorText className="px-2">{problem}</ErrorText>}
      {differing.length > 0 && <ul>{differing.map(row)}</ul>}
      {others.length > 0 && (
        <div>
          {!busy && !problem && (
            <h5 className="mb-0.5 px-2 text-muted-foreground">
              {differing.length ? "Also touched, works as before" : "Touched, works as before"}
            </h5>
          )}
          <ul>{others.map(row)}</ul>
        </div>
      )}
    </div>
  );
}
