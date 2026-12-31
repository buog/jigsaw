/**
 * Asks Jigsaw's chat and Claude Code the same things about the same code, and compares the answers.
 *
 *   npm run eval                                        every case three times
 *   npm run eval -- --cases how,where --runs 1          a small one
 *   npm run eval -- --name before-the-fix               kept apart, to compare with later
 *
 * It uses your Claude account. What is there already is not run again, so one that broke off goes on.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import type { Board } from "../shared/board";
import { CASES, type Case } from "./cases";
import { checkChange, copyFor, diffOf, original, workplace } from "./code";
import { readable, report, SIDES, type Judged, type Pair, type Run, type SideName } from "./report";

const { values } = parseArgs({
  options: {
    cases: { type: "string" },
    runs: { type: "string", default: "3" },
    name: { type: "string", default: "latest" },
    "at-once": { type: "string", default: "4" },
  },
});
const place = await workplace();
// The helper reads this once, when it is loaded. The boards and chats of the app stay out of it.
process.env.BOARD_DATA = path.join(place, "data");
const { claudeCode, jigsaw } = await import("./sides");
const { judge } = await import("./judge");
const { shapeOf } = await import("./shape");
const { loadSettings } = await import("../helper/storage/settings");

const wanted = values.cases?.split(",");
const cases = wanted ? CASES.filter(({ id }) => wanted.includes(id)) : CASES;
const results = path.join(import.meta.dirname, "results", values.name);
await mkdir(results, { recursive: true });
const { answerWith: model } = await loadSettings();
const code = await original(place);
const board = JSON.parse(await readFile(path.join(import.meta.dirname, "board.json"), "utf8")) as Board;
const sides = { jigsaw: jigsaw(board), claude: claudeCode };

/** What was made before, or makes it now. */
async function once<T>(name: string, make: () => Promise<T>): Promise<T> {
  const file = path.join(results, `${name}.json`);
  const known = await readFile(file, "utf8").catch(() => null);
  if (known) return JSON.parse(known) as T;
  const made = await make();
  await writeFile(file, JSON.stringify(made, null, 1));
  console.log(`${new Date().toLocaleTimeString()}  ${name}`);
  return made;
}

async function runSide(one: Case, run: number, side: SideName): Promise<Run> {
  const { dir, done } = await copyFor(place, code, `${values.name}-${one.id}-${run}-${side}`);
  const replies = await sides[side](one, dir);
  const shapes = await Promise.all(replies.map(({ answer }) => shapeOf(answer, dir)));
  const diff = await diffOf(dir);
  const checks = one.change ? await checkChange(dir) : undefined;
  await done();
  return { replies, shapes, diff, checks };
}

const asRead = ({ replies, diff }: Run) =>
  [...replies.map(({ ask, answer }) => `Person: ${ask}\n\n${answer}`), diff && `Changed code:\n${diff}`]
    .filter(Boolean)
    .join("\n\n---\n\n");

async function compare(one: Case, run: number, runs: Pair["runs"]): Promise<Judged> {
  // Taking turns, so that being read first helps neither.
  const order: SideName[] = (CASES.indexOf(one) + run) % 2 ? ["jigsaw", "claude"] : ["claude", "jigsaw"];
  const [first, second] = order;
  const verdict = await judge(one, asRead(runs[first]), asRead(runs[second]), code, model);
  const { better, by, why } = verdict;
  return {
    [first]: verdict.first,
    [second]: verdict.second,
    better: better === "same" ? "same" : better === "first" ? first : second,
    by,
    why,
    readFirst: first,
  } as Judged;
}

async function pairOf(one: Case, run: number): Promise<Pair> {
  const [mine, theirs] = await Promise.all(
    SIDES.map((side) => once(`${one.id}-${run}-${side}`, () => runSide(one, run, side))),
  );
  const runs = { jigsaw: mine, claude: theirs };
  const judged = await once(`${one.id}-${run}-verdict`, () => compare(one, run, runs));
  const pair = { one, run, runs, judged };
  await writeFile(path.join(results, `${one.id}-${run}.md`), readable(pair));
  return pair;
}

const todo = Array.from({ length: Number(values.runs) }, (_, i) =>
  cases.map((one) => ({ one, run: i + 1 })),
).flat();
const pairs: Pair[] = [];
const failed: string[] = [];
await Promise.all(
  // A pair is two sessions at once.
  Array.from({ length: Math.max(1, Math.floor(Number(values["at-once"]) / 2)) }, async () => {
    for (let next = todo.shift(); next; next = todo.shift()) {
      const { one, run } = next;
      await pairOf(one, run).then(
        (pair) => pairs.push(pair),
        (e) => failed.push(`${one.id} ${run}: ${e}`),
      );
    }
  }),
);
pairs.sort((a, b) => CASES.indexOf(a.one) - CASES.indexOf(b.one) || a.run - b.run);
await writeFile(path.join(results, "report.md"), report(pairs, model));
console.log(`\n${path.join(results, "report.md")}`);
if (failed.length) console.log(`Broke off, run it again to go on:\n${failed.join("\n")}`);
process.exit(failed.length ? 1 : 0);
