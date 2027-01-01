import { partsThatFill } from "../../shared/amounts";
import type { BoardSpec, FlowSpec } from "../../shared/board";
import { basic, isAgent, isStore, NAMES, withoutAsides } from "../../shared/basics";
import { namesProducts, saysWhatKind } from "../../shared/databases";
import type { NextStep, Plan } from "../../shared/chat";
import { findQuote, type FileDiff } from "../../shared/diff";
import type { Difference, FlowPairSpec } from "../../shared/explanation";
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
    ...groupsThatListParts(spec),
    ...dashes(spec),
    ...tooManyRows(spec, inside),
    ...agentsOfAnotherKind(spec),
    ...basicsMissing(spec),
    ...spec.flows.flatMap((flow) => brokenLevels(flow, spec)),
    ...(await summaryLikeATagline(root, spec)),
    ...(inside ? tooManyParts(spec) : []),
    ...(await wrongTables(root, spec)),
  ];
}

const tooLong = ({ groups, parts, flows }: BoardSpec) => [
  ...groups
    .filter(({ what }) => what.length > MAX_WHAT_CHARS)
    .map(({ id }) => `group ${id}: "what" is longer than ${MAX_WHAT_CHARS} characters`),
  ...parts
    .filter((part) => part.what.length > MAX_WHAT_CHARS)
    .map((part) => `part ${part.id}: "what" is longer than ${MAX_WHAT_CHARS} characters`),
  ...flows.flatMap(stepsTooLong),
];
const stepsTooLong = ({ id, steps }: FlowSpec) =>
  steps.flatMap(({ text }, i) =>
    text.length > MAX_STEP_CHARS
      ? `flow ${id} step ${i + 1}: the text is longer than ${MAX_STEP_CHARS} characters, too long to read while it plays`
      : [],
  );

type Drawn = Pick<BoardSpec, "wires"> & { parts: Pick<BoardSpec["parts"][number], "id" | "proof">[] };

/** Boxes that fill up must come from somewhere, and a limit must be one the code sets. */
export function brokenLevels(
  { id, steps }: Pick<FlowSpec, "id" | "steps">,
  { parts, wires }: Drawn,
): string[] {
  const matters = partsThatFill({ steps });
  const names = new Map<string, string>();
  const full = new Map<string, number>();
  const pointless = [...new Set(steps.flatMap(({ fills = [] }) => fills.map(({ part }) => part)))]
    .filter((part) => !matters.has(part))
    .map(
      (part) =>
        `flow ${id}: the boxes of ${part} say nothing, since there is no limit and several never wait there and get worked off. Leave out its "fills"`,
    );
  const wrong = steps.flatMap(({ moves, fills = [], proof }, i) =>
    fills.flatMap(({ part, what, to, limit, after }) => {
      const where = `flow ${id} step ${i + 1}: the boxes of ${part}`;
      const known = names.get(part) ?? what;
      const last = full.get(part) ?? 0;
      names.set(part, known);
      full.set(part, to);
      const move = moves[after - 1];
      const wire = wires.find((w) => w.id === move?.wire);
      const quotes = [proof, ...(parts.find((p) => p.id === part)?.proof ?? [])].map(({ quote }) => quote);
      const provesLimit = quotes.some((quote) => new RegExp(`(?<![\\d.])${limit}(?![\\d.])`).test(quote));
      return [
        what === known ? [] : `${where} are "${known}" before and "${what}" here; use one name for them`,
        CODE_NAME.test(what) ? `${where} are called "${what}"; use plain words` : [],
        after > moves.length ? `${where} wait for move ${after}, but the step has ${moves.length}` : [],
        wire && wire.from !== part && wire.to !== part
          ? `${where} change with move ${after}, which neither reaches nor leaves it`
          : [],
        after > 0 && to === last ? `${where} are already at ${to}; leave this out or change it` : [],
        limit && to > limit ? `${where} go over their limit of ${limit}` : [],
        limit && !provesLimit
          ? `${where} have a limit of ${limit}, but neither the quote of the step nor one of the part shows that number. Quote the line that sets it, or leave the limit out`
          : [],
      ].flat();
    }),
  );
  return [...pointless, ...wrong];
}

/** Where things may wait, though no flow shows more than one thing at a time. Many queues are a table in a database. */
export function neverBusy({ parts, wires, flows }: BoardSpec) {
  const steps = flows.flatMap((flow) => flow.steps);
  const moves = steps.flatMap((step) => step.moves);
  if (
    steps.some(({ fills }) => fills?.length) ||
    moves.some(({ count = 1, together }) => count > 1 || together)
  )
    return [];
  const reached = new Set(
    moves.flatMap(({ wire, back }) => (back ? [] : (wires.find((w) => w.id === wire)?.to ?? []))),
  );
  return parts.filter(({ id, kind }) => reached.has(id) && ["queue", "worker", "store"].includes(kind));
}

/** The same, for a flow made to go with an answer. */
export const brokenFlow = (flow: FlowSpec, board: Drawn) => [
  ...stepsTooLong(flow),
  ...brokenLevels(flow, board),
  ...dashes(flow),
  ...flow.steps.flatMap(({ moves }, i) =>
    moves.length ? [] : `flow ${flow.id} step ${i + 1}: nothing moves in it, so there is nothing to see`,
  ),
];

const sameNames = ({ groups, parts }: BoardSpec) =>
  groups
    .filter(({ id, label }) =>
      parts.some((part) => part.group === id && part.name.toLowerCase() === label.toLowerCase()),
    )
    .map(({ id }) => `group ${id}: has the same name as a part in it; say where the part runs or belongs`);

/** The panel lists the parts right below the text. */
const groupsThatListParts = ({ groups, parts }: BoardSpec) =>
  groups
    .filter(({ id, what }) => {
      const named = parts.filter(
        ({ group, name }) => group === id && what.toLowerCase().includes(name.toLowerCase()),
      );
      return named.length > 2;
    })
    .map(({ id }) => `group ${id}: "what" lists its parts; say what they do together`);

/** Quotes are copied from the code, so they may hold any character. */
const dashes = (spec: BoardSpec | FlowSpec) =>
  JSON.stringify(spec, (key, value) => (key === "proof" ? undefined : value)).includes("\u2014")
    ? ["text: contains an em dash; use a comma, a colon or two sentences"]
    : [];

/** Inside a part, its database lists every table it uses. The panel shows the first few. */
const tooManyRows = ({ parts }: BoardSpec, inside: boolean) =>
  parts
    .filter(({ kind, rows }) => rows.length > MAX_ROWS && !(inside && kind === "store"))
    .map((part) => `part ${part.id}: lists more than ${MAX_ROWS} rows; keep the ones that matter most`);

/** An agent that works in the background or answers requests is still an agent first. */
const agentsOfAnotherKind = ({ parts }: BoardSpec) =>
  parts
    .filter((part) => isAgent(part) && part.kind !== "agent")
    .map(
      ({ id, kind }) =>
        `part ${id}: is an AI agent, so its kind is "agent", not "${kind}". If it is no AI, give it another name`,
    );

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

/** What a commit changed, and the parts whose code it made. */
type Change = { files: FileDiff[]; newParts: string[] };

/** What is wrong with the differences Claude sees in a change: unclear at a glance, or not backed up by it. */
export function brokenDifferences(
  { parts }: Pick<BoardSpec, "parts">,
  { files, newParts }: Change,
  differences: Difference[],
): string[] {
  const seen = new Set<string>();
  return differences.flatMap(({ part, before, now, isNew, proof }) => {
    if (!parts.some((p) => p.id === part)) return `${part}: there is no such part. Use the ids listed`;
    if (seen.has(part)) return `${part}: listed twice. Keep what matters most`;
    seen.add(part);
    const file = files.find((f) => f.file === proof.file);
    const code = [before, now].find((text) => text && CODE_NAME.test(text));
    return [
      before?.trim().toLowerCase() === now.trim().toLowerCase()
        ? "before and now are the same. Say what is different, or leave the part out"
        : [],
      code ? `"${code}" names something from the code. Say it in plain words` : [],
      !file || !findQuote(file, proof.quote)
        ? `the quote is not among the changed lines of ${proof.file}. Copy it exactly, or leave the part out`
        : [],
      isNew && !newParts.includes(part) ? "some of its code was there before, so it is not new" : [],
      isNew && before ? "a new part has no before" : [],
    ]
      .flat()
      .map((problem) => `${part}: ${problem}`);
  });
}
/** Such as save_board, saveBoard(), `board` or src/board.ts, but not Node.js. */
const CODE_NAME =
  /`|\w_\w|\w\(\)|\w\/\w+\.\w|\b[a-z][\w-]*\.(tsx?|jsx?|py|go|rs|rb|java|sql|json|ya?ml|toml)\b/;

/** What is wrong with the name of what can be watched. */
export const brokenWatch = (title: string | null): string[] =>
  title && (CODE_NAME.test(title) || title.includes("\u2014"))
    ? [`watch: "${title}" must be plain words, without code names or em dashes`]
    : [];

/** Whether something may travel differently: two parts that work in another way now are connected. */
export const mayBeWatched = ({ wires }: Pick<BoardSpec, "wires">, differences: Difference[]) => {
  const changed = new Set(differences.flatMap(({ part, before }) => (before ? part : [])));
  return wires.some(({ from, to }) => changed.has(from) && changed.has(to));
};

/** What is wrong with two flows that show a change: too hard to follow, or no different where the code is. */
export function brokenFlowPair(files: FileDiff[], { before, now }: FlowPairSpec, board: Drawn): string[] {
  const proven = [...before, ...now].some(({ proof }) =>
    files.some((f) => f.file === proof.file.replace(/^\.?\//, "") && findQuote(f, proof.quote)),
  );
  const seen = (steps: FlowPairSpec["now"]) =>
    JSON.stringify(
      steps.map(({ moves, lines, fills = [] }) => [
        moves.map(({ wire, back }) => [wire, !!back]),
        lines,
        fills.map(({ part, to }) => [part, to]),
      ]),
    );
  return [
    ...(["before", "now"] as const).flatMap((id) => {
      const flow = { id, title: "", steps: { before, now }[id] };
      return [
        ...stepsTooLong(flow),
        ...dashes(flow),
        ...brokenLevels(flow, board),
        ...flow.steps.flatMap(({ title, text, moves, lines }, i) => [
          ...(moves.length || lines.length
            ? []
            : [`flow ${id} step ${i + 1}: nothing moves and no line appears, so there is nothing to see`]),
          ...(CODE_NAME.test(`${title} ${text}`)
            ? [`flow ${id} step ${i + 1}: names something from the code. Say it in plain words`]
            : []),
        ]),
      ];
    }),
    ...(proven
      ? []
      : ["no step quotes a line that the change added or removed. Prove the step that differs with one"]),
    ...(seen(before) === seen(now)
      ? ["both flows look the same on the board. Make the difference visible in what moves or in the lines"]
      : []),
  ];
}

const MAX_CHANGE_TITLE_CHARS = 60;
const MAX_PLAN_CHARS = 260;
/** What is wrong with a change Claude proposes: too long to agree to at a glance, or about parts that are not there. */
export function brokenPlan({ parts }: Pick<BoardSpec, "parts">, plan: Plan): string[] {
  const missing = plan.parts.filter((id) => !parts.some((p) => p.id === id));
  const code = [plan.title, plan.what, plan.decide ?? ""].find((text) => CODE_NAME.test(text));
  return [
    missing.length ? `there is no part ${missing.join(", ")}. Use the ids listed` : [],
    plan.parts.length ? [] : "say which parts it is about",
    plan.title.length > MAX_CHANGE_TITLE_CHARS
      ? `the title is longer than ${MAX_CHANGE_TITLE_CHARS} characters`
      : [],
    plan.decide && plan.decide.length > MAX_PLAN_CHARS
      ? `"decide" is longer than ${MAX_PLAN_CHARS} characters`
      : [],
    plan.what.length > MAX_PLAN_CHARS ? `"what" is longer than ${MAX_PLAN_CHARS} characters` : [],
    code ? `"${code}" names something from the code. Say it in plain words` : [],
  ].flat();
}

const MAX_NEXT_CHARS = 100;
const MAX_REPLY_CHARS = 24;
/** What is wrong with a question under an answer: not one to decide at a glance, or not answered by its buttons. */
export function brokenNext({ question, replies }: NextStep): string[] {
  const code = [question, ...replies].find((text) => CODE_NAME.test(text));
  const long = replies.find((reply) => reply.length > MAX_REPLY_CHARS);
  return [
    question.length > MAX_NEXT_CHARS ? `the question is longer than ${MAX_NEXT_CHARS} characters` : [],
    question.trim().endsWith("?") ? [] : "it must be a question",
    long ? `"${long}" is longer than ${MAX_REPLY_CHARS} characters, too long for a button` : [],
    replies.some((reply) => !reply.trim()) || new Set(replies).size < replies.length
      ? "each reply must say something else"
      : [],
    code ? `"${code}" names something from the code. Say it in plain words` : [],
  ].flat();
}

type Sorted = { title: string; commits: number[] }[];

/** What is wrong with how commits were sorted into changes: one missing or out of order, or an unclear title. */
export function brokenGroups(count: number, changes: Sorted, { titles = true } = {}): string[] {
  const order = changes.flatMap(({ commits }) => commits);
  const complete = order.length === count && order.every((n, i) => n === i + 1);
  return [
    complete
      ? []
      : `the commits must be 1 to ${count}, each once and in order; only commits next to each other can be one change`,
    titles
      ? changes.flatMap(({ title }) => [
          title.length > MAX_CHANGE_TITLE_CHARS
            ? `"${title}" is longer than ${MAX_CHANGE_TITLE_CHARS} characters`
            : [],
          CODE_NAME.test(title) ? `"${title}" names something from the code. Say it in plain words` : [],
          title.includes("\u2014") ? `"${title}" contains an em dash` : [],
        ])
      : [],
  ].flat(2);
}
