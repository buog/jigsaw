import { getSessionInfo } from "@anthropic-ai/claude-agent-sdk";
import type { AttachedFile } from "../../shared/attached";
import type { Board, Group, Part } from "../../shared/board";
import { insideId, isFolder, isInside, projectName, rootId } from "../../shared/board-id";
import {
  goesOn,
  newChatId,
  STOPPED,
  subjectOf,
  toCommit,
  type Chat,
  type Pointed,
  type Turn,
  type Work,
} from "../../shared/chat";
import { parseDiff } from "../../shared/diff";
import { errorMessage } from "../../shared/errors";
import type { AskEvent } from "../../shared/protocol";
import { quotedFiles } from "../../shared/quoted-files";
import { Clash, copyOf, keepCopy, makeCopy, patchOf } from "../storage/copies";
import { cut, MAX_PATCH_CHARS } from "../storage/commits";
import { codeRoot } from "../storage/folders";
import { outerBoards } from "../storage/boards";
import { loadAllAttached, saveAttached } from "../storage/attached";
import { loadChat, saveChat, updateChat } from "../storage/chats";
import { loadSettings } from "../storage/settings";
import { CAN_RUN, tryOut, type TryOut } from "../storage/try-out";
import { ask } from "./ask";
import { change } from "./change";
import { CUT_CHANGE, cutAnswer, makeRequest } from "./prompts";

type Question = {
  boardId: string;
  board: Board;
  chatId: string;
  question: string;
  /** Sent along with it. */
  files?: AttachedFile[];
  part?: Part;
  group?: Group;
  whole?: boolean;
  /** Has the planned change made. "again" starts over from the code as it is now. */
  make?: true | "again";
  /** Sent while Claude was at work, which stopped for it. */
  cut?: boolean;
  abort: AbortController;
  emit(event: AskEvent): void;
};

const MAX_AT_ONCE = 3;
/** How often an answer is saved while it is written. */
const SAVE_EVERY_MS = 2000;
/** The chats whose change is being made right now. */
const making = new Set<string>();
const keyOf = (boardId: string, chatId: string) => `${rootId(boardId)} ${chatId}`;
export const isMakingIn = (boardId: string, chatId: string) => making.has(keyOf(boardId, chatId));
export const isMaking = (project: string) => [...making].some((key) => key.startsWith(`${project} `));

/** A chat as it is. If the app was closed while a change was being made, that has stopped. */
export function asItIs(project: string, chat: Chat): Chat {
  if (chat.work?.state !== "making" || making.has(keyOf(project, chat.id))) return chat;
  return { ...chat, work: { ...chat.work, state: "stopped" } };
}

/** Answers a question in a chat or makes its change, and keeps both. It is saved before the answer too, in case the app is closed. */
export async function answerInChat(asked: Question): Promise<Turn> {
  const { boardId, board, chatId, question, files: attached = [], part, abort, emit } = asked;
  const found = await loadChat(boardId, chatId);
  const asIs = found && asItIs(rootId(boardId), found);
  const wasAt = asked.cut && asIs ? cutIn(asIs) : undefined;
  const known = wasAt?.chat ?? asIs;
  const earlier = known?.turns ?? [];
  const turn: Turn = {
    question,
    ...(attached.length ? { files: attached.map(({ id, name, type }) => ({ id, name, type })) } : {}),
    about: subjectOf(boardId, board, asked),
    answer: "",
    error: STOPPED,
  };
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

  let saving = false;
  let savedAt = Date.now();
  /** Keeps what there is of the answer, in case the app is closed. Its changes may have been settled meanwhile. */
  const saveSoFar = () =>
    updateChat(boardId, chatId, (now) => {
      if (!now) return null;
      const { work, past, closed } = now;
      const sofar = { ...turn, ...(steps.size ? { steps: [...steps] } : {}) };
      return { ...chat, work, past, closed, turns: [...earlier, sofar] };
    });

  function receive(event: AskEvent) {
    if (event.type === "error") error = event.message;
    else if (event.type !== "session") emit(event);
    if (event.type === "text") turn.answer += event.text;
    if (event.type === "title" && !chat.work) chat.title = event.title;
    if (event.type === "offer") Object.assign(turn, { offer: event.title, flow: event.flow });
    if (event.type === "flow") Object.assign(turn, { offer: undefined, flow: event.flow });
    if (event.type === "allow") turn.asksToRun = true;
    if (event.type === "next") turn.next = event.next;
    if (event.type === "checklist") turn.checklist = event.checklist;
    if (event.type === "progress") {
      steps.add(event.text);
      const parts = event.file
        ? quoted.filter(({ files }) => files.has(event.file!)).map(({ id }) => id)
        : [];
      if (parts.length) emit({ type: "highlight", parts });
    }
    if (saving || Date.now() - savedAt < SAVE_EVERY_MS) return;
    saving = true;
    void saveSoFar()
      // The next one, or the last, may work.
      .catch(() => {})
      .finally(() => {
        saving = false;
        savedAt = Date.now();
      });
  }

  /** Whether this makes a change, or goes on with one. */
  const makes = !!asked.make || goesOn(chat.work);
  /** A change can be undone or committed while Claude answers. What this knows of it is then old. */
  function catchUp(now: Chat | null, what: "all" | "past" = "all") {
    if (!now) return;
    chat.past = now.past;
    if (what === "all") chat.work = now.work;
  }

  try {
    await saveAttached(boardId, chatId, attached);
    if (makes) {
      await makeChange(asked, chat, turn, earlier, wasAt ? CUT_CHANGE : "", receive);
      // A plan that is turned down ends as undone too, but not in a turn.
      if (chat.work?.state === "undone") turn.unchanged = true;
    } else {
      await saveChat(boardId, chat);
      const root = await codeRoot(boardId);
      // Claude Code deletes its own records after a while. Ours are then read out to it instead.
      const session = await stillThere(chat.session, root);
      const note = wasAt ? cutAnswer(wasAt.seen, wasAt.proposed) : "";
      const prompt = `${session ? "" : retell(earlier)}${note}${introduce(boardId, board, asked)}${question}`;
      const canChange = isFolder(boardId) && !board.map;
      const all = session ? attached : [...(await sentIn(boardId, chatId, earlier)), ...attached];
      const about = {
        root,
        board,
        question: prompt,
        files: all,
        session,
        abort,
        canChange,
        trying: canChange && (await mayRun(boardId)) ? tryOut(root, root, abort.signal) : undefined,
        toCommit: toCommit(chat),
      };
      for await (const event of closing(ask(about), about.trying)) {
        receive(event);
        if (event.type === "session") chat.session = event.id;
        if (event.type !== "plan") continue;
        turn.plan = event.plan;
        const { title, parts } = event.plan;
        const place = { id: boardId, names: await namesTo(boardId) };
        await updateChat(boardId, chatId, (now) => {
          catchUp(now);
          // The one before stays where it was made, to undo or commit it.
          if (chat.work?.files && !goesOn(chat.work)) chat.past = [...(chat.past ?? []), chat.work];
          chat.work = { state: "planned", title, parts, place, differences: [], files: 0 };
          chat.title = title;
          return chat;
        });
        emit({ type: "work", work: chat.work!, past: chat.past });
      }
    }
  } catch (e) {
    error = errorMessage(e);
  }
  // One thing to decide at a time.
  if (turn.offer || turn.asksToRun || turn.plan) delete turn.next;
  if (turn.offer || turn.flow) turn.place = { id: boardId, names: await namesTo(boardId) };
  if (abort.signal.aborted) error = STOPPED;
  if (steps.size) turn.steps = [...steps];
  const empty = !turn.answer && !turn.next && !turn.flow && !turn.plan && !turn.made;
  turn.error = error ?? (empty ? "No answer came back. Try again." : undefined);
  await updateChat(boardId, chatId, (now) => {
    catchUp(now, makes ? "past" : "all");
    return chat;
  });
  return turn;
}

const mayRun = async (boardId: string) =>
  CAN_RUN && (await loadSettings()).runsChecks.includes(rootId(boardId));

/** Throws away what the checks ran in, however it ends. */
async function* closing(events: AsyncGenerator<AskEvent>, trying?: TryOut) {
  try {
    yield* events;
  } finally {
    await trying?.done();
  }
}

/** What Claude was at when a message made it stop, and the chat to go on with. Undefined if it was done already. */
function cutIn(chat: Chat) {
  const last = chat.turns.at(-1);
  // Only a change that was begun has a copy.
  const begun = !!chat.work?.copy;
  const proposed = !!last?.plan && chat.work?.state === "planned" && !begun;
  if (!last || (last.error !== STOPPED && !proposed)) return undefined;
  const turns = [...chat.turns.slice(0, -1), { ...last, error: undefined }];
  // Stopped before it had changed a file, it still goes on.
  const work = chat.work && begun && chat.work.state === "planned" ? { state: "stopped" as const } : {};
  return {
    chat: { ...chat, turns, ...(chat.work ? { work: { ...chat.work, ...work } } : {}) },
    seen: last.answer,
    proposed,
  };
}

/** How many files from earlier in a chat to send again. */
const MAX_SENT_AGAIN = 5;

/** The files that were sent before, for a Claude that was not there. */
const sentIn = (boardId: string, chatId: string, turns: Turn[]) =>
  loadAllAttached(boardId, chatId, turns.flatMap((turn) => turn.files ?? []).slice(-MAX_SENT_AGAIN));

const stillThere = async (session: string | undefined, dir: string) =>
  session && (await getSessionInfo(session, { dir })) ? session : undefined;

/** Makes the change of a chat in a copy, or goes on with it. */
async function makeChange(
  asked: Question,
  chat: Chat,
  turn: Turn,
  earlier: Turn[],
  /** Goes before the message. */
  note: string,
  receive: (event: AskEvent) => void,
) {
  const { boardId, board, chatId, question, files: attached = [], make, abort, emit } = asked;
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
  /** Whether Claude got to its end, and did not break off. */
  let finished = false;
  /** How the tests went last, and on which code. */
  let tested: { passed: boolean; patch: string } | undefined;
  try {
    // Each change has a copy of its own, so that the ones before can still be undone.
    const copy = work.copy ?? (goesOn(work) ? chatId : newChatId());
    move({ state: "making", copy, clash: undefined });
    await saveChat(boardId, chat);
    const project = rootId(boardId);
    const root = await codeRoot(boardId);
    const old = await copyOf(project, copy);
    /** Going on in the same copy. A new one has nothing in it that Claude did before. */
    const same = old && goesOn({ ...work, state: before }) && make !== "again";
    const oldPatch = make === "again" && old ? cut(await patchOf(old), MAX_PATCH_CHARS) : "";
    const dir = same ? old : await makeCopy(root, project, copy);
    const session = same ? await stillThere(chat.workSession, dir) : undefined;
    const plan = earlier.findLast((one) => one.plan)?.plan ?? { ...work, what: "" };
    const request = session
      ? `${note}${introduce(boardId, board, asked)}${question}`
      : make
        ? makeRequest(plan, retell(earlier, ""), oldPatch)
        : `${retell(earlier)}${note}${introduce(boardId, board, asked)}${question}`;
    try {
      const onDifferences = (title: string, differences: Work["differences"]) => {
        chat.title = title;
        move({ title, differences, parts: [...new Set([...differences.map((d) => d.part), ...work.parts])] });
      };
      const all = session ? attached : [...(await sentIn(boardId, chatId, earlier)), ...attached];
      const trying = (await mayRun(boardId)) ? tryOut(dir, root, abort.signal) : undefined;
      const onTests = async (passed: boolean) => void (tested = { passed, patch: await patchOf(dir) });
      const task = { dir, board, request, files: all, session, trying, onTests, abort, onDifferences };
      for await (const event of closing(change(task), trying)) {
        receive(event);
        if (event.type === "session") chat.workSession = event.id;
        if (event.type === "error") throw new Error(event.message);
      }
      finished = !abort.signal.aborted;
    } finally {
      const patch = await patchOf(dir);
      const files = parseDiff(patch).length;
      // Anything changed after the tests ran was not tested.
      const tests = tested?.patch === patch ? (tested.passed ? "passed" : "failed") : undefined;
      const ended = abort.signal.aborted ? "stopped" : "ready";
      // When there was nothing to change, offering it again would only go round in circles.
      move({ files, tests, state: files ? ended : finished ? "undone" : "planned" });
      if (files) turn.made = copy;
    }
    if (chat.work?.state === "ready") await putInFolder(root, dir, move);
  } catch (e) {
    // Such as when the copy could not be made. What there was is still there.
    if (chat.work?.state === "making") move({ state: before });
    else if (!finished && chat.work?.state === "ready") move({ state: "stopped" });
    throw e;
  } finally {
    making.delete(key);
  }
}

/** A finished change goes into the person's folder by itself. If it does not fit, it waits in its copy. */
async function putInFolder(root: string, dir: string, move: (to: Partial<Work>) => void) {
  try {
    await keepCopy(root, dir);
    move({ state: "kept" });
  } catch (e) {
    if (!(e instanceof Clash)) throw e;
    move({ clash: e.files });
  }
}

/** The names of the boards on the way to this one, the project first. */
async function namesTo(boardId: string) {
  const inner = (await outerBoards(boardId)).map(
    ({ board, part }) => board.parts.find((p) => p.id === part)?.name ?? part,
  );
  return [projectName(boardId), ...inner.reverse()];
}

function introduce(boardId: string, board: Board, { part, group, whole }: Pointed) {
  if (whole) return isInside(boardId) ? `About the whole project, not only "${board.name}": ` : "";
  if (part) return `About the part "${part.name}" (id ${part.id}): `;
  if (group) return `About the group "${group.label}" (id ${group.id}): `;
  return isInside(boardId) ? `About the inside of "${board.name}": ` : "";
}

/** The most of an earlier conversation to repeat, counted from its end. */
const MAX_RETOLD_CHARS = 20_000;

/** What was said before, for a Claude that was not there. */
function retell(turns: Turn[], next = "My next question:\n\n") {
  if (!turns.length) return "";
  const said = turns.map(
    ({ question, files, about, answer, offer, next: asked, plan }) =>
      `Person: ${about ? `(about ${about}) ` : ""}${files ? `(with ${files.map(({ name }) => name).join(", ")}) ` : ""}${question}\nYou: ${answer}${plan ? ` (You proposed this change: ${plan.title}. ${plan.what})` : ""}${offer ? ` (You offered to show the flow "${offer}".)` : ""}${asked ? ` (You asked: ${asked.question} They could pick: ${asked.replies.join(", ")}.)` : ""}`,
  );
  return `Our conversation so far:\n\n${said.join("\n\n").slice(-MAX_RETOLD_CHARS)}\n\n${next}`;
}
