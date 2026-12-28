import { KeyRound } from "lucide-react";
import type { Part } from "@shared/board";
import type { Column, TableLink } from "@shared/tables";
import { PagedSection } from "@/components/PagedSection";
import { Section } from "@/components/Section";
import { CodeSnippet } from "../../code/CodeSnippet";
import { TableRow } from "./TableRow";

type Props = { boardId: string; table: Part; onSelect(tableId: string): void };

/** One table: what it is for if that is known, the tables it is linked with, every column, and the SQL that makes it. */
export function TableDetails({ boardId, table, onSelect }: Props) {
  const links = table.links ?? [];
  const columns = table.columns ?? [];
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      {table.what && <p className="select-text">{table.what}</p>}
      <Links title="Points at" links={links.filter((link) => link.outgoing)} onSelect={onSelect} />
      <Links title="Pointed at by" links={links.filter((link) => !link.outgoing)} onSelect={onSelect} />
      <Section title={`${columns.length} columns`}>
        <ul className="divide-y overflow-hidden rounded-lg border select-text">
          {columns.map((column) => (
            <ColumnRow key={column.name} column={column} />
          ))}
        </ul>
      </Section>
      <PagedSection title="Code" items={table.proof} pageSize={1}>
        {([proof]) => <CodeSnippet board={boardId} file={proof.file} line={proof.line} />}
      </PagedSection>
    </div>
  );
}

type LinksProps = { title: string; links: TableLink[]; onSelect(tableId: string): void };

function Links({ title, links, onSelect }: LinksProps) {
  if (!links.length) return null;
  return (
    <Section title={title}>
      <div className="-mx-2">
        {links.map((link) => (
          <TableRow
            key={`${link.id} ${link.column}`}
            name={link.name}
            note={link.column}
            onClick={() => onSelect(link.id)}
          />
        ))}
      </div>
    </Section>
  );
}

function ColumnRow({ column: { name, type, primary, optional, references } }: { column: Column }) {
  const kind = `${type}${optional ? ", optional" : ""}${references ? `, points at ${references}` : ""}`;
  return (
    <li
      title={`${name}: ${kind}`}
      className="flex items-center gap-1.5 px-2.5 py-1 font-mono text-[11px] leading-[18px]"
    >
      <span className="max-w-7/10 shrink-0 truncate">{name}</span>
      {primary && <KeyRound aria-label="Primary key" className="size-3 shrink-0 text-muted-foreground" />}
      <span className="min-w-0 flex-1 truncate text-right text-muted-foreground">
        {references ? `→ ${references.slice(references.lastIndexOf(".") + 1)}` : type}
        {optional && "?"}
      </span>
    </li>
  );
}
