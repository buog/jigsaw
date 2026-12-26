import { query, tool } from "@anthropic-ai/claude-agent-sdk";
import { BoardSpec, type Board, type Part, type Stage } from "../../shared/board";
import { DRAW_INSIDE, DRAW_REPOSITORY, insideRequest } from "../claude/prompts";
import { failureOf, filesReadIn, readOnlySession } from "../claude/session";
import { verify } from "./verify";

const TIME_LIMIT_MS = 20 * 60_000;
const MAX_TRIES = 5;
const MAX_PROBLEMS_SHOWN = 40;

type Checked = Awaited<ReturnType<typeof verify>>;
type Subject = {
  root: string;
  repo: string;
  sha: string;
  /** Set when drawing the inside of a part instead of the whole repository. */
  inside?: { outer: Board; part: Part };
  report(stage: Stage, filesRead: number): void;
};

/** Has Claude study the code and submit a board, sending back every claim the code does not support. */
export async function draw({ root, repo, sha, inside, report }: Subject): Promise<Board> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIME_LIMIT_MS);
  const result: { best: Checked | null; tries: number; accepted: boolean } = {
    best: null,
    tries: 0,
    accepted: false,
  };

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
      const checked = await verify(root, spec as BoardSpec);
      if (isBetter(checked, result.best)) result.best = checked;
      if (!checked.problems.length) {
        result.accepted = true;
        return { content: [{ type: "text", text: "Accepted. You are finished." }] };
      }
      enter("fixing");
      const problems = checked.problems.slice(0, MAX_PROBLEMS_SHOWN).join("\n- ");
      return { content: [{ type: "text", text: `Not accepted yet:\n- ${problems}` }], isError: true };
    },
  );

  try {
    const messages = query({
      prompt: inside ? insideRequest(repo, inside.outer, inside.part) : `Study ${repo} and submit its board.`,
      options: {
        ...readOnlySession(root, inside ? DRAW_INSIDE : DRAW_REPOSITORY, [submit], abort),
        effort: inside ? "low" : "medium",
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
  }

  if (!result.best) throw new Error("Claude could not back up a board with the code.");
  const { board, problems } = result.best;
  return { ...board, repo, sha, madeAt: new Date().toISOString(), dropped: problems.length };
}

function isBetter(next: Checked, best: Checked | null) {
  if (!next.board.flows.length) return false;
  return !best || !next.problems.length || size(next) >= size(best);
}
const size = ({ board }: Checked) =>
  board.parts.length + board.wires.length + board.flows.reduce((n, f) => n + f.steps.length, 0);
