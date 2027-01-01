import type { BoardSpec } from "../../shared/board";
import { basic, isAgent, isStore, NAMES, withoutAsides } from "../../shared/basics";
import { namesProducts, saysWhatKind } from "../../shared/databases";
import { readInside } from "../storage/repository";
import { rowsThatAreNoTables } from "../storage/tables";

/** About what someone can read while a step plays, or at a glance in the side panel. */
const MAX_STEP_CHARS = 150;
const MAX_WHAT_CHARS = 170;
/** Eight of its own and two neighbours. */
const MAX_PARTS_INSIDE = 10;
const MAX_ROWS = 12;

/**
 * What makes a true board hard to use. Each rule comes from a mistake in an earlier drawing. The prompt asks for the
 * same, but only what is checked here holds for every repository.
 */
export async function brokenRules(root: string, spec: BoardSpec, inside: boolean): Promise<string[]> {
  return [
    ...tooLong(spec),
    ...sameNames(spec),
    ...dashes(spec),
    ...tooManyRows(spec, inside),
    ...basicsMissing(spec),
    ...(await summaryLikeATagline(root, spec)),
    ...(inside ? tooManyParts(spec) : []),
    ...(await wrongTables(root, spec)),
  ];
}

const tooLong = ({ parts, flows }: BoardSpec) => [
  ...parts
    .filter((part) => part.what.length > MAX_WHAT_CHARS)
    .map((part) => `part ${part.id}: "what" is longer than ${MAX_WHAT_CHARS} characters`),
  ...flows.flatMap((flow) =>
    flow.steps.flatMap(({ text }, i) =>
      text.length > MAX_STEP_CHARS
        ? `flow ${flow.id} step ${i + 1}: the text is longer than ${MAX_STEP_CHARS} characters, too long to read while it plays`
        : [],
    ),
  ),
];

const sameNames = ({ groups, parts }: BoardSpec) =>
  groups
    .filter(({ id, label }) =>
      parts.some((part) => part.group === id && part.name.toLowerCase() === label.toLowerCase()),
    )
    .map(({ id }) => `group ${id}: has the same name as a part in it; say where the part runs or belongs`);

/** Quotes are copied from the code, so they may hold any character. */
const dashes = (spec: BoardSpec) =>
  JSON.stringify(spec, (key, value) => (key === "proof" ? undefined : value)).includes("\u2014")
    ? ["text: contains an em dash; use a comma, a colon or two sentences"]
    : [];

/** Inside a part, its database lists every table it uses. The panel shows the first few. */
const tooManyRows = ({ parts }: BoardSpec, inside: boolean) =>
  parts
    .filter(({ kind, rows }) => rows.length > MAX_ROWS && !(inside && kind === "store"))
    .map((part) => `part ${part.id}: lists more than ${MAX_ROWS} rows; keep the ones that matter most`);

/** The app lists these for each part, since people ask them first. */
function basicsMissing({ parts }: BoardSpec) {
  return parts.flatMap((part) => {
    const { kind, basics = [] } = part;
    const missing = (label: string, like: string) =>
      basic(part, label) ? [] : `add ${label} to its basics, such as ${like}`;
    const type = basic(part, "Type") ?? "";
    const problems = [
      isStore(part) && !saysWhatKind(type)
        ? `Type "${type}" does not say what kind of store this is; name the product, such as "Postgres 17"`
        : [],
      isAgent(part) ? [missing("Framework", '"Pi 1.12"'), missing("Model", '"Claude Opus 5.6"')].flat() : [],
      kind === "app" ? missing("Framework", '"Next.js 16"') : [],
      kind === "model" ? missing("Models", '"Claude Opus, GPT"') : [],
      basics
        .filter(({ label, value }) => !namesProducts(value) && !(isStore(part) && label === "Type"))
        .map(({ label, value }) => `${label} "${value}" is a name from the code; say it in plain words`),
      basics
        .filter(({ label, value }) => NAMES.includes(label) && withoutAsides(value) !== value.trim())
        .map(
          ({ label, value }) => `${label} "${value}" says more than a name; write "${withoutAsides(value)}"`,
        ),
      new Set(basics.map(({ label }) => label)).size < basics.length ? "its basics use a label twice" : [],
    ];
    return problems.flat().map((problem) => `part ${part.id}: ${problem}`);
  });
}

/** Agents whose effort is not given. The code may not set one, so this is only worth asking about. */
export const agentsWithoutEffort = ({ parts }: BoardSpec) =>
  parts.filter((part) => part.kind !== "model" && basic(part, "Model") && !basic(part, "Effort"));

const TAGLINE =
  /^(?:[\w'.-]+\s+){1,4}is (?:an?|the)\b|\b(?:self-hosted|open[- ]source|all-in-one|end-to-end|lightweight|powerful|scalable|next-generation|platform|solution)\b/i;
const MAX_SUMMARY_CHARS = 240;
/** This many words in a row are no accident. */
const COPIED_WORDS = 7;

/** People want to be told what it does, not sold it. */
async function summaryLikeATagline(root: string, { summary }: BoardSpec) {
  const readme = (await readInside(root, "README.md").catch(() => null)) ?? "";
  const problem = TAGLINE.test(summary)
    ? "reads like a tagline"
    : summary.length > MAX_SUMMARY_CHARS
      ? `is longer than ${MAX_SUMMARY_CHARS} characters`
      : sharesWords(summary, readme)
        ? "is copied from the README"
        : null;
  return problem
    ? [
        `summary: ${problem}; tell a friend what someone does with it, what happens then and what they get, in your own everyday words`,
      ]
    : [];
}

function sharesWords(text: string, source: string) {
  const wordsOf = (from: string) => from.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  const words = wordsOf(text);
  const all = ` ${wordsOf(source).join(" ")} `;
  return words.some(
    (_, i) =>
      i + COPIED_WORDS <= words.length && all.includes(` ${words.slice(i, i + COPIED_WORDS).join(" ")} `),
  );
}

const tooManyParts = ({ parts }: BoardSpec) =>
  parts.length > MAX_PARTS_INSIDE
    ? [
        `parts: ${parts.length} is too many for the inside of a part; combine them into ${MAX_PARTS_INSIDE} or fewer`,
      ]
    : [];

async function wrongTables(root: string, { parts }: BoardSpec) {
  const wrong = await Promise.all(
    parts.map(async (part) =>
      (await rowsThatAreNoTables(root, part)).map(
        (label) =>
          `part ${part.id} row "${label}": the SQL files make no table or view of that name; write its exact name or leave the row out`,
      ),
    ),
  );
  return wrong.flat();
}
