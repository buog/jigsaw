import { query, tool } from "@anthropic-ai/claude-agent-sdk";
import { keepPlaces } from "../../shared/arrangement";
import { BoardSpec, type Board, type Part, type Stage } from "../../shared/board";
import {
  DRAW_INSIDE,
  DRAW_REPOSITORY,
  insideRequest,
  previousDrawing,
  updateRequest,
} from "../claude/prompts";
import { failureOf, filesReadIn, sessionIn } from "../claude/session";
import type { Changed } from "../storage/commits";
import { loadSettings } from "../storage/settings";
import { unlistedTables, type UnlistedTable } from "../storage/table-uses";
import { agentsWithoutEffort, brokenRules, neverBusy } from "./rules";
import { verify } from "./verify";

const TIME_LIMIT_MS = 20 * 60_000;
const MAX_TRIES = 5;
const MAX_PROBLEMS_SHOWN = 40;

type Checked = Awaited<ReturnType<typeof verify>> & { broken: string[] };
type Subject = {
  root: string;
  repo: string;
  sha: string;
  /** Set when drawing the inside of a part instead of the whole repository. */
  inside?: { outer: Board; part: Part };
  /** The last drawing of the same thing. */
  previous?: Board | null;
  /** What changed in the code since then. Without it, all of the code is read again. */
  changed?: Changed;
  /** Stops the drawing, which then fails. */
  signal: AbortSignal;
  report(stage: Stage, filesRead: number): void;
};

/** Has Claude study the code and submit a board, sending back every claim the code does not support. */
export async function draw({
  root,
  repo,
  sha,
  inside,
  previous,
  changed,
  signal,
  report,
}: Subject): Promise<Board> {
  signal.throwIfAborted();
  const abort = new AbortController();
  const cancel = () => abort.abort();
  signal.addEventListener("abort", cancel);
  const timer = setTimeout(() => abort.abort(), TIME_LIMIT_MS);
  const result: { best: Checked | null; tries: number; accepted: boolean } = {
    best: null,
    tries: 0,
    accepted: false,
  };

  /** Tables and agents Claude was asked about. It may have a reason to leave one out, so each is asked about once. */
  const asked = new Set<string>();
  const notAsked = (about: string) => !asked.has(about) && !!asked.add(about);
  const files = new Set<string>();
  let stage: Stage = "reading";
  const enter = (next: Stage) => report((stage = next), files.size);
  enter("reading");

  const submit = tool(
    "submit_board",
    "Submit the finished board. Returns any problems to fix.",
    BoardSpec.shape,
    async (spec) => {
      result.tries++;
      enter("checking");
      const [proven, rules, unlisted] = await Promise.all([
        verify(root, spec as BoardSpec),
        brokenRules(root, spec as BoardSpec, !!inside),
        // The board of a whole repository lists only the tables that matter most.
        inside ? unlistedTables(root, spec as BoardSpec) : [],
      ]);
      const tables = unlisted.filter(({ table }) => notAsked(`table ${table}`));
      const agents = agentsWithoutEffort(spec as BoardSpec).filter(({ id }) => notAsked(`effort of ${id}`));
      const quiet = neverBusy(spec as BoardSpec);
      const broken = [
        ...rules,
        ...(quiet.length && notAsked("busy") ? [askBusy(quiet.map(({ id }) => id))] : []),
        ...(tables.length ? [askAbout(tables)] : []),
        ...agents.map(({ id }) => askEffort(id)),
      ];
      const checked = { ...proven, broken };
      if (isBetter(checked, result.best)) result.best = checked;
      if (isClean(checked)) {
        result.accepted = true;
        return { content: [{ type: "text", text: "Accepted. You are finished." }] };
      }
      enter("fixing");
      const problems = [...checked.problems, ...broken].slice(0, MAX_PROBLEMS_SHOWN).join("\n- ");
      return { content: [{ type: "text", text: `Not accepted yet:\n- ${problems}` }], isError: true };
    },
  );

  /** For an update that turns out to change nothing on the board. */
  let unchanged: Board | null = null;
  const stillRight = tool(
    "still_right",
    "Say that nothing on the board has to change. Returns any quotes that are no longer in the code.",
    {},
    async () => {
      const { board, problems } = await verify(root, previous!);
      if (problems.length)
        return { content: [{ type: "text", text: `Not so:\n- ${problems.join("\n- ")}` }], isError: true };
      unchanged = { ...previous!, ...board };
      result.accepted = true;
      return { content: [{ type: "text", text: "Accepted. You are finished." }] };
    },
  );
  const updating = previous && changed;
  const request = updating
    ? updateRequest(repo, previous, changed, (await verify(root, previous)).problems)
    : inside
      ? insideRequest(repo, inside.outer, inside.part)
      : `Study ${repo} and submit its board.`;
  try {
    const { drawWith } = await loadSettings();
    const messages = query({
      prompt: request + (previous && !updating ? previousDrawing(previous) : ""),
      options: {
        ...(await sessionIn({
          root,
          model: drawWith,
          system: inside ? DRAW_INSIDE : DRAW_REPOSITORY,
          tools: updating ? [submit, stillRight] : [submit],
          abort,
        })),
        effort: inside || updating ? "low" : "medium",
        maxTurns: 150,
        persistSession: false,
      },
    });
    for await (const message of messages) {
      filesReadIn(root, message).forEach((file) => files.add(file));
      enter(stage);
      const failure = failureOf(message);
      if (failure && !result.best) throw new Error(failure);
      if (result.accepted || result.tries >= MAX_TRIES) break;
    }
  } catch (e) {
    // A board that is mostly verified is still worth keeping.
    if (!result.best)
      throw abort.signal.aborted ? new Error("This took more than 20 minutes, so it was stopped.") : e;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
  signal.throwIfAborted();

  if (unchanged) return unchanged;
  if (!result.best) throw new Error("Claude could not back up a board with the code.");
  const { board, problems } = result.best;
  const drawn = { ...board, repo, sha, madeAt: new Date().toISOString(), dropped: problems.length };
  return previous ? keepPlaces(previous, drawn) : drawn;
}

const askEffort = (id: string) =>
  `part ${id}: does the code set how hard its model thinks, such as an effort or thinking level? If so, add it to its basics as Effort. If not, leave it out`;

const askBusy = (ids: string[]) =>
  `flows: every flow shows one thing at a time. Look in the code behind ${ids.join(", ")} for a queue or a table of jobs, a limit on how many run at once, or a number of tries. If there is one, change the flow it belongs to so that it is seen under load: several come in with "count", some wait while others run, and "fills" shows how many. If there is none, submit the same again`;

const askAbout = (tables: UnlistedTable[]) =>
  `tables: code in or beside the files you quote also uses ${tables.map(({ table, file }) => `${table} (${file})`).join(", ")}. Read it. List every one of these that this part itself uses on its database, the most used first, and add the work done with them if the board leaves it out. Skip those that belong to something else`;

const isClean = ({ problems, broken }: Checked) => !problems.length && !broken.length;

function isBetter(next: Checked, best: Checked | null) {
  if (!next.board.flows.length) return false;
  return !best || isClean(next) || size(next) >= size(best);
}
const size = ({ board }: Checked) =>
  board.parts.length + board.wires.length + board.flows.reduce((n, f) => n + f.steps.length, 0);
