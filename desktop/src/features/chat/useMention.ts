import { useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import type { Part } from "@shared/board";
import { call } from "@/lib/helper";
import { mentionAt, mentionsFor, withMention, type Mention } from "./mention";

type Typed = { project: string; parts: Part[]; text: string; caret: number };

/** The list that opens while an @ is typed, and the keys that work in it. */
export function useMention({ project, parts, text, caret }: Typed, onChange: (to: Changed) => void) {
  const id = useId();
  const typed = mentionAt(text, caret);
  const isTyped = typed !== null;
  const query = typed?.query ?? "";
  const [files, setFiles] = useState<string[]>([]);
  /** Which one is lit, for as long as the same is typed. */
  const [lit, setLit] = useState({ query, at: 0 });
  const [closedAt, setClosedAt] = useState<number>();
  useEffect(() => {
    // Read again each time, as files come and go.
    if (isTyped) call("files", { board: project }).then(setFiles, () => {});
  }, [isTyped, project]);

  const found = useMemo(
    () => (isTyped ? mentionsFor(query, parts, files) : []),
    [isTyped, query, parts, files],
  );
  const mentions = typed?.from === closedAt ? [] : found;
  const at = lit.query === query ? Math.min(lit.at, mentions.length - 1) : 0;

  const pick = (mention: Mention) => typed && onChange(withMention(text, typed.from, caret, mention));

  /** Whether the list used this key, so the box should not. */
  function onKey(e: KeyboardEvent) {
    if (!isTyped && closedAt !== undefined) setClosedAt(undefined);
    if (!mentions.length || e.nativeEvent.isComposing) return false;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) setLit({ query, at: (at + step + mentions.length) % mentions.length });
    else if (e.key === "Escape") setClosedAt(typed?.from);
    else if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") pick(mentions[at]);
    else return false;
    e.preventDefault();
    return true;
  }
  return { id, mentions, at, pick, onKey };
}
type Changed = { text: string; caret: number };
