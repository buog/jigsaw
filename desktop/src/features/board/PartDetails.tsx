import { Search } from "lucide-react";
import type { Board, Part } from "@shared/board";
import { basicsOf } from "@shared/basics";
import type { ChatSummary } from "@shared/chat";
import { canLookInside } from "@shared/inside";
import { Facts } from "@/components/Facts";
import { PagedSection } from "@/components/PagedSection";
import { Section } from "@/components/Section";
import { SpinnerOrStop } from "@/components/SpinnerOrStop";
import { Button } from "@/components/ui/button";
import { ChatRow } from "../chat/ChatRow";
import { CodeSnippet } from "../code/CodeSnippet";
import { Connections } from "./Connections";
import { connectionsOf } from "./model";
import { ContentRow } from "./ContentRow";
import { HowItWorks } from "./HowItWorks";
import { PartKindLabel } from "./PartIcon";
import { AllTablesRow, TableRow } from "./tables";
import { useTables } from "./useTables";

/** The rest are a click away, on their map. */
const MAX_TABLES = 10;
const MAX_CHATS = 4;

type Props = {
  boardId: string;
  board: Board;
  part: Part;
  /** Whether its inside is ready, or being drawn. */
  drawn: boolean;
  drawing: boolean;
  /** What was asked and changed about it. */
  chats: ChatSummary[];
  onOpenChat(id: string): void;
  onSelect(partId: string): void;
  onOpen(partId: string): void;
  /** Stops the drawing of its inside. */
  onStop(partId: string): void;
  onOpenTable(tableId: string): void;
  onOpenAllTables(): void;
};

/** A look at a part: what kind of thing it is, what it does, its basics, the tables of a database, how it works, what it talks to, and its code. */
export function PartDetails({
  boardId,
  board,
  part,
  drawn,
  drawing,
  chats,
  onOpenChat,
  onSelect,
  onOpen,
  onStop,
  onOpenTable,
  onOpenAllTables,
}: Props) {
  const found = useTables(boardId, part);
  const tables = found?.tables;
  // One table too many is not worth a row that says so.
  const shown = tables && tables.length > MAX_TABLES + 1 ? tables.slice(0, MAX_TABLES) : tables;
  const basics = found ? basicsOf(part, found.facts) : [];
  const others = found ? part.rows.filter((row) => !found.rows.includes(row.label)) : [];
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      <div className="space-y-2">
        <PartKindLabel part={part} />
        <p className="select-text">{part.what}</p>
      </div>
      {basics.length > 0 && (
        <Section title="Basics">
          <Facts facts={basics} />
        </Section>
      )}
      {(canLookInside(boardId, part) || drawn || !!tables?.length) && (
        <Button
          variant="outline"
          size="sm"
          className="group/stop w-full text-[13px] shadow-none"
          // The second click of a double click must not stop what the first one started.
          onClick={(e) => (!drawing ? onOpen(part.id) : e.detail < 2 && onStop(part.id))}
        >
          {drawing ? <SpinnerOrStop className="size-3.5" /> : <Search className="size-3.5" />}
          {drawing ? (
            <StopLabel />
          ) : tables?.length ? (
            "See the columns"
          ) : drawn ? (
            "Look inside"
          ) : (
            "Draw the inside"
          )}
        </Button>
      )}
      {!!tables?.length && (
        <Section title={found?.total ? "Main tables" : "Tables"}>
          <div className="-mx-2">
            {shown?.map((table) => (
              <TableRow
                key={table.id}
                name={table.name}
                note={`${table.columns} columns`}
                onClick={() => onOpenTable(table.id)}
              />
            ))}
            {found?.total ? (
              <AllTablesRow total={found.total} onClick={onOpenAllTables} />
            ) : (
              shown !== tables && <AllTablesRow total={tables.length} onClick={() => onOpen(part.id)} />
            )}
          </div>
        </Section>
      )}
      {!!part.how?.length && <HowItWorks boardId={boardId} rules={part.how} />}
      {chats.length > 0 && (
        <PagedSection title="History" items={chats} pageSize={MAX_CHATS}>
          {(some) => (
            <div className="-mx-2">
              {some.map((chat) => (
                <ChatRow key={chat.id} chat={chat} onOpen={onOpenChat} />
              ))}
            </div>
          )}
        </PagedSection>
      )}
      <Connections items={connectionsOf(board, part.id)} onSelect={onSelect} />
      {others.length > 0 && (
        <Section title={tables?.length ? "Also here" : (part.rowsTitle ?? "Contains")}>
          <ul className="divide-y overflow-hidden rounded-lg border">
            {others.map((row) => (
              <ContentRow key={`${row.label} ${row.value}`} boardId={boardId} row={row} />
            ))}
          </ul>
        </Section>
      )}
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

/** Changes along with the spinner beside it. */
const StopLabel = () => (
  <>
    <span className="group-hover/stop:hidden group-focus-visible/stop:hidden">Drawing the inside</span>
    <span className="hidden group-hover/stop:inline group-focus-visible/stop:inline">Stop drawing</span>
  </>
);
