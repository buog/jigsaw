import type { Case } from "./cases";
import type { Verdict } from "./judge";
import type { Shape } from "./shape";
import type { Reply } from "./sides";

export const SIDES = ["jigsaw", "claude"] as const;
export type SideName = (typeof SIDES)[number];
export type Run = {
  replies: Reply[];
  shapes: Shape[];
  diff: string;
  checks?: { works: boolean; project: boolean };
};
type Score = Verdict["first"];
export type Judged = Record<SideName, Score> & {
  better: SideName | "same";
  by: Verdict["by"];
  why: string;
  readFirst: SideName;
};
export type Pair = { one: Case; run: number; runs: Record<SideName, Run>; judged?: Judged };

const NAMES = { jigsaw: "Jigsaw", claude: "Claude Code" };
const mean = (some: number[]) => (some.length ? some.reduce((a, b) => a + b, 0) / some.length : NaN);
const round = (n: number, digits = 0) => (Number.isNaN(n) ? "-" : n.toFixed(digits));
const range = (some: number[]) =>
  some.length ? `${round(Math.min(...some))}-${round(Math.max(...some))}` : "-";
const row = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`;
const table = (head: string[], rows: (string | number)[][]) =>
  [row(head), row(head.map(() => "---")), ...rows.map(row)].join("\n");

/** All that was measured, as Markdown. */
export function report(pairs: Pair[], model: string) {
  const of = (side: SideName, some = pairs) => some.map(({ runs }) => runs[side]);
  const replies = (side: SideName, some = pairs) => of(side, some).flatMap((run) => run.replies);
  const shapes = (side: SideName, some = pairs) => of(side, some).flatMap((run) => run.shapes);
  const scores = (side: SideName, some = pairs) => some.flatMap(({ judged }) => judged?.[side] ?? []);
  const known = (some: (number | null)[]) => some.filter((n) => n !== null);
  const told = (some: Score[]) => mean(some.flatMap(({ facts }) => facts.map(Number))) * 100;
  const wins = (some: Pair[]) => {
    const count = (who: Judged["better"]) => some.filter(({ judged }) => judged?.better === who).length;
    return `${count("jigsaw")} / ${count("same")} / ${count("claude")}`;
  };
  const both = (name: string, value: (side: SideName) => string) => [name, value("jigsaw"), value("claude")];
  const cases = [...new Set(pairs.map(({ one }) => one))];
  const unshown = (side: SideName) => {
    const all = shapes(side).flatMap((shape) => shape.unshown);
    return [...new Set(all)].map((kind) => `${kind} ${all.filter((k) => k === kind).length}`).join(", ");
  };

  return `# Jigsaw's chat beside Claude Code

${pairs.length} pairs of runs over ${cases.length} cases, ${model}. Made by \`npm run eval\`.

## Judged without knowing who wrote what

Jigsaw better / same / Claude Code better: **${wins(pairs)}**. The one read first was better in ${pairs.filter(({ judged }) => judged?.better === judged?.readFirst).length} of ${pairs.length}, which should be near half.

${table(
  ["", NAMES.jigsaw, NAMES.claude],
  [
    both("Facts told, of those a good answer holds", (s) => `${round(told(scores(s)))}%`),
    both("Claims that the code shows to be false", (s) => `${scores(s).flatMap((x) => x.wrong).length}`),
    both("Direct, 1 to 5", (s) => round(mean(scores(s).map((x) => x.direct)), 1)),
    both("Clear, 1 to 5", (s) => round(mean(scores(s).map((x) => x.clear)), 1)),
  ],
)}

## Measured, on average for each message

${table(
  ["", NAMES.jigsaw, NAMES.claude],
  [
    both("Seconds until the first text", (s) => round(mean(known(replies(s).map((r) => r.firstText))))),
    both("Seconds until the answer begins", (s) => round(mean(known(replies(s).map((r) => r.answerAt))))),
    both("Seconds until it is done", (s) => round(mean(replies(s).map((r) => r.took)))),
    both("Tokens written", (s) => round(mean(replies(s).map((r) => r.written)))),
    both("Tokens read, new", (s) => round(mean(replies(s).map((r) => r.read)))),
    both("Tokens read, from the cache", (s) => round(mean(replies(s).map((r) => r.readAgain)))),
    both("Tools called", (s) => round(mean(replies(s).map((r) => r.tools.length)), 1)),
    both("Words in the answer", (s) => round(mean(shapes(s).map((x) => x.words)))),
    both("Headings", (s) => round(mean(shapes(s).map((x) => x.headings)), 1)),
    both("List items", (s) => round(mean(shapes(s).map((x) => x.bullets)), 1)),
    both("Tables", (s) => round(mean(shapes(s).map((x) => x.tables)), 1)),
    both("Code blocks", (s) => round(mean(shapes(s).map((x) => x.fences)), 1)),
    both("File and line references", (s) => round(mean(shapes(s).map((x) => x.references)), 1)),
    both(
      "Of those, not a path from the root, so a link in Jigsaw would not open",
      (s) => `${shapes(s).reduce((sum, x) => sum + x.brokenReferences, 0)}`,
    ),
    both("Paths without a line", (s) => round(mean(shapes(s).map((x) => x.barePaths)), 1)),
    both("Answers with formatting Jigsaw cannot show", (s) => unshown(s) || "none"),
    both("Runs with an error", (s) => `${replies(s).filter((r) => r.error).length}`),
  ],
)}

## Case by case

Jigsaw first, then Claude Code.

${table(
  ["Case", "Better: J / same / C", "Facts", "False claims", "Words", "Seconds (range)", "Tools"],
  cases.map((one) => {
    const some = pairs.filter((pair) => pair.one === one);
    const two = (value: (side: SideName) => string) => SIDES.map(value).join(" · ");
    return [
      one.id,
      wins(some),
      two((s) => `${round(told(scores(s, some)))}%`),
      two((s) => `${scores(s, some).flatMap((x) => x.wrong).length}`),
      two((s) => round(mean(shapes(s, some).map((x) => x.words)))),
      two((s) => range(replies(s, some).map((r) => r.took))),
      two((s) => round(mean(replies(s, some).map((r) => r.tools.length)))),
    ];
  }),
)}

${changes(pairs)}
## What decided each one

${pairs
  .filter(({ judged }) => judged)
  .map(({ one, run, judged }) => {
    const better = judged!.better === "same" ? "Same" : `${NAMES[judged!.better]}, by ${judged!.by}`;
    const wrong = SIDES.flatMap((s) => judged![s].wrong.map((claim) => `  - False in ${NAMES[s]}: ${claim}`));
    return [`- **${one.id} ${run}**: ${better}. ${judged!.why}`, ...wrong].join("\n");
  })
  .join("\n")}
`;
}

function changes(pairs: Pair[]) {
  const some = pairs.filter(({ one }) => one.change);
  if (!some.length) return "";
  const passed = (side: SideName, what: "works" | "project") =>
    `${some.filter(({ runs }) => runs[side].checks?.[what]).length} of ${some.length}`;
  return `## Changes to the code

${table(
  ["", NAMES.jigsaw, NAMES.claude],
  [
    ["Does what was asked", passed("jigsaw", "works"), passed("claude", "works")],
    ["Types and tests of the project pass", passed("jigsaw", "project"), passed("claude", "project")],
  ],
)}
`;
}

/** What each side said, side by side, to read for yourself. */
export const readable = ({ one, run, runs }: Pair) =>
  [
    `# ${one.id} ${run}`,
    ...SIDES.flatMap((side) => [
      `## ${NAMES[side]}`,
      ...runs[side].replies.map(
        (r) =>
          `**${r.ask}**\n\n${r.answer}\n\n_${round(r.took)}s, ${r.written} tokens written. Tools: ${r.tools.join(", ") || "none"}${r.shown?.offer ? `. Offered to show: ${r.shown.offer}` : ""}${r.shown?.next ? `. Asked with buttons: ${r.shown.next}` : ""}${r.error ? `. Error: ${r.error}` : ""}_`,
      ),
      ...(runs[side].diff ? [`\`\`\`diff\n${runs[side].diff}\n\`\`\``] : []),
    ]),
  ].join("\n\n");
