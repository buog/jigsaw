import { partsThatFill } from "@shared/amounts";
import type { Flow, Step, Tone, Wire } from "@shared/board";
import { clamp } from "@/lib/geometry";
import type { WirePath } from "../canvas/wire-path";

/** All times are in seconds from the start of the story. */
export type Move = {
  wire: string;
  back: boolean;
  label: string;
  tone: Tone;
  from: string;
  to: string;
  /** From when the first one leaves until the last one is there. */
  start: number;
  end: number;
  /** When each one leaves. All take equally long. */
  leaves: number[];
  /** Whether it ends up as a box on a card, or was one. */
  boxed: boolean;
};
export type StatusLine = { part: string; text: string; tone: Tone; at: number };
/** How full a part is, and how that changes during a step. */
export type Level = {
  part: string;
  what: string;
  limit?: number;
  /** The most it ever holds in this flow. */
  most: number;
  tone: Tone;
  before: number;
  /** One for every box that comes or goes. */
  changes: { at: number; to: number }[];
};
export type Beat = {
  start: number;
  end: number;
  focus: Set<string>;
  moves: Move[];
  lines: StatusLine[];
  /** Of every part that has been filled so far, also those this step leaves alone. */
  levels: Level[];
};

/** Just enough for the camera to be on its way before something moves. */
const SETTLE = 0.3;
const WORDS_PER_SECOND = 4;
const BETWEEN_MOVES = 0.5;
const TRAVEL_SPEED = 320;
/** Between things that travel one after another. */
const BETWEEN_PACKETS = 0.35;
/** Time to take in how a step ended. */
const LINGER = 1.8;

const readingTime = (text: string) => text.trim().split(/\s+/).length / WORDS_PER_SECOND;

type Scene = { wires: Wire[]; paths: Record<string, WirePath> };

/**
 * Turns a story into times. The moves of a step start right away, one after another, so that a click is answered at
 * once. The step then stays until its words can be read too.
 */
export function buildTimeline(whole: Flow, { wires, paths }: Scene): Beat[] {
  const flow = withFillsThatMatter(whole);
  const wireById = new Map(wires.map((w) => [w.id, w]));
  let clock = 0;
  let levels: Level[] = [];
  return flow.steps.map((step) => {
    const start = clock;
    const first = start + SETTLE;
    const read = first + readingTime(`${step.title} ${step.text}`);
    let at = first;
    let last: Move | undefined;
    const moves = step.moves.flatMap((move): Move[] => {
      const wire = wireById.get(move.wire);
      const path = paths[move.wire];
      if (!wire || !path) return [];
      const [from, to] = move.back ? [wire.to, wire.from] : [wire.from, wire.to];
      const leave = move.together && last ? last.start : at;
      const leaves = Array.from({ length: move.count ?? 1 }, (_, i) => leave + i * BETWEEN_PACKETS);
      const end = leaves[leaves.length - 1] + clamp(path.length / TRAVEL_SPEED, 1.2, 2.6);
      const timed = {
        wire: wire.id,
        back: !!move.back,
        label: move.label,
        tone: move.tone ?? "normal",
        from,
        to,
        start: leave,
        end,
        leaves,
        boxed: !!step.fills?.some(({ part }) => part === from || part === to),
      };
      at = Math.max(at, end + BETWEEN_MOVES);
      last = timed;
      return [timed];
    });
    const lines = step.lines.map((line, i): StatusLine => {
      const cause = moves[Math.min(line.after, moves.length) - 1];
      return {
        part: line.part,
        text: line.text,
        tone: line.tone ?? "normal",
        at: cause ? cause.end + 0.1 : first + i * 0.25,
      };
    });
    levels = nextLevels(levels, step, moves);
    clock = Math.max(read, ...[...moves.map((m) => m.end), ...lines.map((l) => l.at)].map((t) => t + LINGER));
    return {
      start,
      end: clock,
      focus: new Set(step.focus),
      moves,
      lines,
      levels: levels.map((level) => ({ ...level, most: mostIn(flow, level.part) })),
    };
  });
}

/** Older boards also have boxes that say nothing. */
function withFillsThatMatter(flow: Flow): Flow {
  const shown = partsThatFill(flow);
  const steps = flow.steps.map((step) => ({
    ...step,
    fills: step.fills?.filter(({ part }) => shown.has(part)),
  }));
  return { ...flow, steps };
}

const mostIn = (flow: Flow, part: string) =>
  Math.max(...flow.steps.flatMap(({ fills = [] }) => fills.filter((f) => f.part === part).map((f) => f.to)));

/** Carries every level on from the last step, with what this one changes. */
function nextLevels(last: Level[], step: Step, moves: Move[]): Level[] {
  const next = new Map<string, Level>(
    last.map((level) => [level.part, { ...level, before: levelAt(level), changes: [] }]),
  );
  for (const { part, what, limit, to, after, tone = "normal" } of step.fills ?? []) {
    const known: Level = next.get(part) ?? { part, what, tone, most: to, before: 0, changes: [] };
    const now = levelAt(known);
    const cause = moves[Math.min(after, moves.length) - 1];
    const times = cause ? boxTimes(cause, part, Math.abs(to - now)) : [];
    const changes = times.map((at, i) => ({ at, to: now + (i + 1) * Math.sign(to - now) }));
    next.set(part, {
      ...known,
      what,
      limit: limit ?? known.limit,
      tone,
      ...(cause ? { changes: [...known.changes, ...changes] } : { before: to, changes: [] }),
    });
  }
  return [...next.values()];
}

/** Boxes leave a part together with what travels, and are there when it arrives. */
function boxTimes({ from, end, leaves }: Move, part: string, boxes: number) {
  const travel = end - leaves[leaves.length - 1];
  const wait = from === part ? 0 : travel;
  return Array.from({ length: boxes }, (_, i) => {
    const packet = Math.floor((i * leaves.length) / boxes);
    // More boxes than packets: they follow each other quickly.
    const rest = i - Math.ceil((packet * boxes) / leaves.length);
    return leaves[packet] + wait + rest * 0.12;
  });
}

/** How many boxes are full at a time, or after everything has happened. */
export const levelAt = ({ before, changes }: Level, time = Infinity) =>
  changes.reduce((now, change) => (time >= change.at ? change.to : now), before);

/** No story: one endless, empty beat. */
export const RESTING_TIMELINE: Beat[] = [
  { start: 0, end: Infinity, focus: new Set(), moves: [], lines: [], levels: [] },
];

export const beatAt = (timeline: Beat[], time: number) => {
  const found = timeline.findIndex((beat) => time < beat.end);
  return found < 0 ? timeline.length - 1 : found;
};

/** Parts that are sending or have just received something. */
export function activeParts(beat: Beat, time: number) {
  const active = new Set<string>();
  for (const move of beat.moves) {
    if (time >= move.start - 0.2 && time < move.end) active.add(move.from);
    if (time >= move.end - 0.15 && time < move.end + 1.3) active.add(move.to);
  }
  return active;
}
