import { Search } from "lucide-react";
import type { Board, Part } from "@shared/board";
import { PagedSection } from "@/components/PagedSection";
import { Button } from "@/components/ui/button";
import { CodeSnippet } from "../code/CodeSnippet";
import { Connections } from "./Connections";
import { canLookInside, connectionsOf } from "./model";
import { ContentRow } from "./ContentRow";
import { HowItWorks } from "./HowItWorks";

const ROWS_PER_PAGE = 5;

type Props = {
  boardId: string;
  board: Board;
  part: Part;
  onSelect(partId: string): void;
  onOpen(partId: string): void;
};

/** Explains a part: what it does, how it works, what is in it and what it talks to. */
export function PartDetails({ boardId, board, part, onSelect, onOpen }: Props) {
  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-4">
      <p className="mb-2 truncate font-mono text-[11px] text-muted-foreground select-text">{part.tech}</p>
      <div className="space-y-2 select-text">
        <p>{part.what}</p>
        {part.about && <p className="text-muted-foreground">{part.about}</p>}
        {part.why && <p className="text-muted-foreground">{part.why}</p>}
      </div>
      {canLookInside(boardId, part) && (
        <Button
          variant="outline"
          size="sm"
          className="w-full text-[13px] shadow-none"
          onClick={() => onOpen(part.id)}
        >
          <Search className="size-3.5" />
          Look inside
        </Button>
      )}
      {!!part.how?.length && <HowItWorks boardId={boardId} rules={part.how} />}
      <PagedSection title={part.rowsTitle ?? "Contains"} items={part.rows} pageSize={ROWS_PER_PAGE}>
        {(rows) => (
          <ul className="divide-y overflow-hidden rounded-lg border">
            {rows.map((row) => (
              <ContentRow key={`${row.label} ${row.value}`} boardId={boardId} row={row} />
            ))}
          </ul>
        )}
      </PagedSection>
      <Connections items={connectionsOf(board, part.id)} onSelect={onSelect} />
      <PagedSection title="Code" items={part.proof} pageSize={1}>
        {([proof]) => (
          <CodeSnippet
            key={`${proof.file}:${proof.line}`}
            board={boardId}
            file={proof.file}
            line={proof.line}
          />
        )}
      </PagedSection>
    </div>
  );
}
