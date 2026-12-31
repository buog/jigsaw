import { attachedProblem, type AttachedFile } from "@shared/attached";

/** A message that was sent while Claude was at work. It goes out as soon as Claude has stopped for it. */
export type Waiting = {
  question: string;
  files?: AttachedFile[];
  about?: string;
  part?: string;
  group?: string;
  whole?: boolean;
  board: string;
};

/** Several sent in a row go out as one, or Claude would stop again for each. The last says what they are about. */
export function together([first, ...others]: Waiting[]): { next: Waiting; rest: Waiting[] } {
  let next = first;
  for (const [i, one] of others.entries()) {
    const files = [...(next.files ?? []), ...(one.files ?? [])];
    if (attachedProblem(files)) return { next, rest: others.slice(i) };
    next = {
      ...one,
      question: `${next.question}\n\n${one.question}`,
      files: files.length ? files : undefined,
    };
  }
  return { next, rest: [] };
}
