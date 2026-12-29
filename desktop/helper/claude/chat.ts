import { getSessionInfo } from "@anthropic-ai/claude-agent-sdk";
import type { Board, Part } from "../../shared/board";
import { insideId, isFolder, isInside, projectName, rootId } from "../../shared/board-id";
import { goesOn, subjectOf, type Chat, type Turn, type Work } from "../../shared/chat";
import { parseDiff } from "../../shared/diff";
import { errorMessage } from "../../shared/errors";
import type { AskEvent, Settled } from "../../shared/protocol";
import { quotedFiles } from "../../shared/quoted-files";
import { Clash, copyOf, keepCopy, makeCopy, patchOf, takeBack } from "../storage/copies";
import { cut, MAX_PATCH_CHARS } from "../storage/commits";
import { codeRoot } from "../storage/folders";
import { outerBoards } from "../storage/boards";
import { loadChat, saveChat } from "../storage/chats";
import { ask } from "./ask";
import { change } from "./change";
import { makeRequest } from "./prompts";

type Question = {
  boardId: string;
  board: Board;
  chatId: string;
  question: string;
  part?: Part;
  /** Has the planned change made. "again" starts over from the code as it is now. */
  make?: true | "again";
  abort: AbortController;
  emit(event: AskEvent): void;
};

const MAX_AT_ONCE = 3;
/** The chats whose change is being made right now. */
const making = new Set<string>();
const keyOf = (boardId: string, chatId: string) => `${rootId(boardId)} ${chatId}`;
export const isMaking = (project: string) => [...making].some((key) => key.startsWith(`${project} `));

/** A chat as it is. If the app was closed while a change was being made, that has stopped. */
export function asItIs(project: string, chat: Chat): Chat {
  if (chat.work?.state !== "making" || making.has(keyOf(project, chat.id))) return chat;
  return { ...chat, work: { ...chat.work, state: "stopped" } };
}

/** Answers a question in a chat or makes its change, and keeps both. It is saved before the answer too, in case the app is closed. */
export async function answerInChat(asked: Question): Promise<Turn> {
  const { boardId, board, chatId, question, part, abort, emit } = asked;
  const found = await loadChat(boardId, chatId);
  const known = found && asItIs(rootId(boardId), found);
  const earlier = known?.turns ?? [];
  const turn: Turn = { question, about: subjectOf(boardId, board, part), answer: "", error: "Stopped" };
  const chat: Chat = {
    ...known,
    id: chatId,
    at: new Date().toISOString(),
    turns: [...earlier, turn],
    ...(part ? { parts: [...new Set([...(known?.parts ?? []), insideId(boardId, part.id)])] } : {}),
  };
  /** The files that prove each part, to tell which one is being changed. */
  const quoted = board.parts.map(({ id, ...rest }) => ({ id, files: quotedFiles(rest) }));
  const steps = new Set<string>();
  let error: string | undefined;

  function receive(event: AskEvent) {
    if (event.type === "error") error = event.message;
    else if (event.type !== "session") emit(event);
    if (event.type === "text") turn.answer += event.text;
    if (event.type === "title" && !chat.work) chat.title = event.title;
    if (event.type === "offer") Object.assign(turn, { offer: event.title, flow: event.flow });
    if (event.type === "flow") Object.assign(turn, { offer: undefined, flow: event.flow });
    if (event.type === "checklist") turn.checklist = event.checklist;
    if (event.type === "progress") {
      steps.add(event.text);
      const parts = event.file
        ? quoted.filter(({ files }) => files.has(event.file!)).map(({ id }) => id)
        : [];
      if (parts.length) emit({ type: "highlight", parts });
    }
  }

  try {
    if (asked.make || goesOn(chat.work)) await makeChange(asked, chat, earlier, receive);
    else {
      await saveChat(boardId, chat);
      const root = await codeRoot(boardId);
      // Claude Code deletes its own records after a while. Ours are then read out to it instead.
      const session = await stillThere(chat.session, root);
      const prompt = `${session ? "" : retell(earlier)}${introduce(boardId, board, part)}${question}`;
      const canChange = isFolder(boardId) && !board.map;
      for await (const event of ask({ root, board, question: prompt, session, abort, canChange })) {
        receive(event);
        if (event.type === "session") chat.session = event.id;
        if (event.type !== "plan") continue;
        turn.plan = event.plan;
        const { title, parts } = event.plan;
        const place = { id: boardId, names: await namesTo(boardId) };
        chat.work = { state: "planned", title, parts, place, differences: [], files: 0 };
        chat.title = title;
        emit({ type: "work", work: chat.work });
      }
    }
  } catch (e) {
    error = errorMessage(e);
  }
  if (turn.offer || turn.flow) turn.place = { id: boardId, names: await namesTo(boardId) };
  if (abort.signal.aborted) error = "Stopped";
  if (steps.size) turn.steps = [...steps];
  const empty = !turn.answer && !turn.flow && !turn.plan && chat.work?.state !== "ready";
  turn.error = error ?? (empty ? "No answer came back. Try again." : undefined);
  await saveChat(boardId, chat);
  return turn;
}

const stillThere = async (session: string | undefined, dir: string) =>
  session && (await getSessionInfo(session, { dir })) ? session : undefined;

/** Makes the change of a chat in a copy, or goes on with it. */
async function makeChange(
  { boardId, board, chatId, question, part, make, abort, emit }: Question,
  chat: Chat,
  earlier: Turn[],
  receive: (event: AskEvent) => void,
) {
  const { work } = chat;
  if (!work) throw new Error("There is no change to make here yet. Say what you want to change.");
  const key = keyOf(boardId, chatId);
  if (making.has(key)) throw new Error("This change is being made already.");
  if (making.size >= MAX_AT_ONCE)
    throw new Error("Three changes are being made already. Start this one when one of them is done.");
  making.add(key);
  const before = work.state;
  const move = (to: Partial<Work>) => {
    chat.work = { ...chat.work!, ...to };
    emit({ type: "work", work: chat.work });
  };
  try {
    move({ state: "making" });
    await saveChat(boardId, chat);
    const project = rootId(boardId);
    const old = await copyOf(project, chatId);
    /** Going on in the same copy. A new one has nothing in it that Claude did before. */
    const same = old && goesOn({ ...work, state: before }) && make !== "again";
    const oldPatch = make === "again" && old ? cut(await patchOf(old), MAX_PATCH_CHARS) : "";
    const dir = same ? old : await makeCopy(await codeRoot(boardId), project, chatId);
    const session = same ? await stillThere(chat.workSession, dir) : undefined;
    const plan = earlier.findLast((turn) => turn.plan)?.plan ?? { ...work, what: "" };
    const request = session
      ? `${introduce(boardId, board, part)}${question}`
      : make
        ? makeRequest(plan, retell(earlier, ""), oldPatch)
        : `${retell(earlier)}${question}`;
    try {
      const onDifferences = (title: string, differences: Work["differences"]) => {
        chat.title = title;
        move({ title, differences, parts: [...new Set([...differences.map((d) => d.part), ...work.parts])] });
      };
      for await (const event of change({ dir, board, request, session, abort, onDifferences })) {
        receive(event);
        if (event.type === "session") chat.workSession = event.id;
        if (event.type === "error") throw new Error(event.message);
      }
    } finally {
      const files = parseDiff(await patchOf(dir)).length;
      const ended = abort.signal.aborted ? "stopped" : "ready";
      move({ files, state: files ? ended : "planned" });
    }
  } catch (e) {
    // Such as when the copy could not be made. What there was is still there.
    if (chat.work?.state === "making") move({ state: before });
    else if (chat.work?.state === "ready") move({ state: "stopped" });
    throw e;
  } finally {
    making.delete(key);
  }
}

/** Puts the change of a chat into the person's folder, or leaves it out, or takes it out again. */
export async function settle(boardId: string, chatId: string, keep: boolean): Promise<Settled> {
  const project = rootId(boardId);
  const chat = await loadChat(boardId, chatId);
  const dir = await copyOf(project, chatId);
  // A plan that was turned down has no copy.
  const dropped = chat?.work?.state === "planned" && !keep;
  if (!chat?.work || (!dir && !dropped)) throw new Error("This change is no longer here.");
  if (making.has(keyOf(boardId, chatId))) throw new Error("This change is still being made.");
  const { work } = chat;
  try {
    if (dir && keep && work.state !== "kept") await keepCopy(await codeRoot(boardId), dir);
    if (dir && !keep && work.state === "kept") await takeBack(await codeRoot(boardId), dir);
  } catch (e) {
    if (e instanceof Clash) return { work, clash: e.files };
    throw e;
  }
  chat.work = { ...work, state: keep ? "kept" : "undone" };
  chat.at = new Date().toISOString();
  await saveChat(boardId, chat);
  return { work: chat.work };
}

/** The names of the boards on the way to this one, the project first. */
async function namesTo(boardId: string) {
  const inner = (await outerBoards(boardId)).map(
    ({ board, part }) => board.parts.find((p) => p.id === part)?.name ?? part,
  );
  return [projectName(boardId), ...inner.reverse()];
}

function introduce(boardId: string, board: Board, part?: Part) {
  if (part) return `About the part "${part.name}" (id ${part.id}): `;
  return isInside(boardId) ? `About the inside of "${board.name}": ` : "";
}

/** The most of an earlier conversation to repeat, counted from its end. */
const MAX_RETOLD_CHARS = 20_000;

/** What was said before, for a Claude that was not there. */
export function retell(turns: Turn[], next = "My next question:\n\n") {
  if (!turns.length) return "";
  const said = turns.map(
    ({ question, about, answer, offer, plan }) =>
      `Person: ${about ? `(about ${about}) ` : ""}${question}\nYou: ${answer}${plan ? ` (You proposed this change: ${plan.title}. ${plan.what})` : ""}${offer ? ` (You offered to show the flow "${offer}".)` : ""}`,
  );
  return `Our conversation so far:\n\n${said.join("\n\n").slice(-MAX_RETOLD_CHARS)}\n\n${next}`;
}
