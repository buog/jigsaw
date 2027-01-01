import { useState } from "react";
import type { Part } from "@shared/board";
import { Section } from "@/components/Section";
import { CodeSnippet } from "../code/CodeSnippet";

type Rule = NonNullable<Part["how"]>[number];

/** What a part does in order, with its fallbacks and refusals. Clicking a line shows the code behind it. */
export function HowItWorks({ boardId, rules }: { boardId: string; rules: Rule[] }) {
  return (
    <Section title="How it works">
      <ol className="-mx-2">
        {rules.map((rule, i) => (
          <RuleRow key={rule.text} boardId={boardId} number={i + 1} rule={rule} />
        ))}
      </ol>
    </Section>
  );
}

function RuleRow({ boardId, number, rule }: { boardId: string; number: number; rule: Rule }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        title={!rule.proof.file ? undefined : open ? "Hide the code" : "Show the code"}
        // A shared board comes without its code.
        disabled={!rule.proof.file}
        onClick={() => setOpen(!open)}
        className="flex w-full gap-2 rounded-md px-2 py-1 text-left leading-[19px] outline-none enabled:hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="w-3 shrink-0 text-muted-foreground tabular-nums">{number}</span>
        <span className="min-w-0">{rule.text}</span>
      </button>
      {open && (
        <div className="px-2 pt-1 pb-2 pl-7">
          <CodeSnippet board={boardId} file={rule.proof.file} line={rule.proof.line} />
        </div>
      )}
    </li>
  );
}
