/**
 * Saves a project from the app for the demo on the website: its board, the insides that are drawn, and real answers to
 * the questions the board suggests. Asking them uses Claude. The files they quote are only saved if they are not on
 * GitHub, where the demo gets them otherwise.
 *
 *   bun marketing/record-demo.ts <helper program> <data folder> <board id> <id in projects.ts>
 */
import { spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import type { Board } from "@shared/board";
import { insideId } from "@shared/board-id";
import { newChatId } from "@shared/chat";
import type { AskEvent, Command, Input, Output, Reply } from "@shared/protocol";
import type { DemoData } from "./demo/data";

const [program, data, root, project] = process.argv.slice(2);
if (!program || !data || !root || !project)
  throw new Error("Give the helper program, the data folder, the board id and what to call it in the demo.");

const helper = spawn(program, {
  env: { ...process.env, BOARD_DATA: data },
  stdio: ["pipe", "pipe", "inherit"],
});
const waiting = new Map<number, (reply: Reply) => void>();
createInterface({ input: helper.stdout }).on("line", (line) => {
  const reply = JSON.parse(line) as Reply;
  waiting.get(reply.id)?.(reply);
});
let nextId = 1;
const call = <C extends Command>(command: C, input: Input<C>, onEvent?: (event: AskEvent) => void) =>
  new Promise<Output<C>>((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, (reply) => {
      if ("event" in reply) onEvent?.(reply.event);
      else if ("error" in reply) reject(new Error(reply.error));
      else resolve(reply.data as Output<C>);
    });
    helper.stdin.write(`${JSON.stringify({ id, command, input })}\n`);
  });

async function boardsFrom(id: string): Promise<DemoData["boards"]> {
  const { board, drawnInside = [] } = await call("status", { board: id });
  if (!board) throw new Error(`${id} is not drawn.`);
  const insides = await Promise.all(drawnInside.map((part) => boardsFrom(insideId(id, part))));
  // Nothing can be drawn on the website, so parts without a drawing do not offer one.
  const parts = board.parts.map((part) => (drawnInside.includes(part.id) ? part : { ...part, leaf: true }));
  // Only the questions of the project itself get answers.
  const questions = id === root ? board.questions : [];
  return [{ id, board: { ...board, parts, questions } }, ...insides.flat()];
}

async function answer(question: string): Promise<DemoData["answers"][number]> {
  const highlight = new Set<string>();
  const turn = await call("ask", { board: root, chat: newChatId(), question }, (event) => {
    if (event.type === "highlight") event.parts.forEach((part) => highlight.add(part));
  });
  // A flow that still has to be made cannot be made on the website, so it is not offered.
  const offer = turn.flow && turn.offer;
  return { question, highlight: [...highlight], turn: { ...turn, offer, next: undefined } };
}

/** Every file a board or an answer points at. */
function filesIn(boards: Board[], texts: string[]) {
  const quoted = [...JSON.stringify(boards).matchAll(/"file":"([^"]+)"/g)];
  const mentioned = [...texts.join("\n").matchAll(/`([^`\s]+\.\w+):\d+/g)];
  return [...new Set([...quoted, ...mentioned].map(([, file]) => file))];
}

const boards = await boardsFrom(root);
const answers = await Promise.all(boards[0].board.questions.map(answer));
const files = filesIn(
  boards.map((b) => b.board),
  answers.map((a) => a.turn.answer),
);

const out = fileURLToPath(new URL(`./public/data/${project}`, import.meta.url));
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "demo.json"), JSON.stringify({ boards, answers } satisfies DemoData));
await Promise.all(
  files.map(async (file) => {
    // Quotes on a board are checked, but an answer can have a wrong path in it. That needs correcting by hand.
    const text = await call("file", { board: root, path: file }).catch(() => null);
    if (text === null) return console.warn(`Not in the code, so correct it in demo.json: ${file}`);
    if (boards[0].board.repo.includes("/")) return;
    const to = join(out, "files", `${file}.txt`);
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, text);
  }),
);
// Whoever shows someone's code has to show its license as well, with the notice some have beside it.
const names = ["LICENSE", "LICENSE.md", "LICENSE.txt", "license.md"];
const licenses = await Promise.all(names.map((path) => call("file", { board: root, path }).catch(() => "")));
const license = licenses.find(Boolean);
if (!license) throw new Error(`${root} has no license, so its code cannot be shown.`);
const notice = await call("file", { board: root, path: "NOTICE" }).catch(() => "");
writeFileSync(join(out, "LICENSE.txt"), [license, notice].filter(Boolean).join("\n\n"));
console.log(`${boards.length} boards, ${answers.length} answers, ${files.length} files`);
helper.stdin.end();
