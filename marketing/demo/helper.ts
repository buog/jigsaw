import { insideId, projectName } from "@shared/board-id";
import type { Chat } from "@shared/chat";
import { drawnParts } from "@shared/drawn-parts";
import type { AskEvent, Command, Input, Output } from "@shared/protocol";
import { defaults } from "@shared/settings";
import { toShare } from "@shared/shared-board";
import type { DemoData } from "./data";
import { ASK_IN_APP, NEEDS_APP } from "./needs-app";
import { projectIn } from "./projects";

/** Stands in for the app's helper program, with drawings and answers that were saved earlier. */

const WORD_MS = 18;

const folder = `/data/${projectIn(location.search).id}`;
const load = async (path: string) => {
  const reply = await fetch(`${folder}/${path}`);
  if (!reply.ok) throw new Error(NEEDS_APP);
  return reply;
};
const demo: Promise<DemoData> = load("demo.json").then((reply) => reply.json());
export const projectId = demo.then(({ boards }) => boards[0].id);

/** Code that is on GitHub comes from there, as it was when it was drawn, so we keep no copy of it. */
async function file({ path }: Input<"file">) {
  const { repo, sha } = (await demo).boards[0].board;
  if (!repo.includes("/")) return (await load(`files/${path}.txt`)).text();
  const url = `https://raw.githubusercontent.com/${repo}/${sha}/${path.split("/").map(encodeURIComponent).join("/")}`;
  const reply = await fetch(url).catch(() => null);
  if (!reply?.ok) throw new Error("Could not get this file from GitHub. Try again later.");
  return reply.text();
}

type Answers = { [C in Command]?: (input: Input<C>) => Promise<Output<C>> };

const answers: Answers = {
  async list() {
    const { id, board } = (await demo).boards[0];
    const { repo, summary, madeAt } = board;
    return [{ id, repo, name: projectName(id), summary, madeAt, folder: null }];
  },
  async status({ board: id }) {
    const { boards } = await demo;
    const board = boards.find((b) => b.id === id)?.board;
    if (!board) throw new Error(NEEDS_APP);
    const outer = boards.flatMap((b) =>
      b.board.parts.filter((p) => insideId(b.id, p.id) === id).map((p) => ({ board: b.board, part: p.id })),
    );
    const drawnInside = board.parts
      .map((p) => p.id)
      .filter((p) => boards.some((b) => b.id === insideId(id, p)));
    return { board, outer, drawnInside, drawingInside: [], drawingAhead: false };
  },
  async draw({ board, again }) {
    const known = (await demo).boards.some((b) => b.id === board);
    if (again || !known) throw new Error(NEEDS_APP);
    return null;
  },
  parts: async () => drawnParts((await demo).boards),
  progress: async () => ({ drawn: true }),
  ahead: async () => null,
  news: async () => null,
  stop: async () => null,
  tables: async () => null,
  chats: async () => [],
  settings: async () => defaults(),
  account: async () => null,
  apiKey: async () => null,
  setup: async () => ({ installed: true, signedIn: true }),
  async share({ board: id }) {
    const inside = (one: { id: string }) => one.id === id || one.id.startsWith(`${id}~`);
    const boards = (await demo).boards.filter((one) => inside(one) && !one.board.map);
    return toShare(boards.map((one) => ({ inside: one.id.slice(id.length + 1), board: one.board })));
  },
  async openLink({ url }) {
    window.open(url, "_blank", "noopener");
    return null;
  },
  file,
};

export async function call<C extends Command>(command: C, input: Input<C>): Promise<Output<C>> {
  const answer = answers[command] as ((input: Input<C>) => Promise<Output<C>>) | undefined;
  if (!answer) throw new Error(NEEDS_APP);
  return answer(input);
}

/** Gives a saved answer, a word at a time, as it arrives in the app. */
export function streamAnswer({ question }: Input<"ask">, onEvent: (event: AskEvent) => void) {
  let stopped = false;
  async function answer(): Promise<Chat["turns"][number]> {
    const saved = (await demo).answers.find((a) => a.question === question.trim());
    if (!saved) throw new Error(ASK_IN_APP);
    onEvent({ type: "highlight", parts: saved.highlight });
    let text = "";
    for (const word of saved.turn.answer.split(/(?<=\s)/)) {
      if (stopped) return { ...saved.turn, answer: text };
      text += word;
      onEvent({ type: "text", text: word });
      await new Promise((next) => setTimeout(next, WORD_MS));
    }
    return saved.turn;
  }
  return { done: answer(), stop: () => void (stopped = true) };
}
