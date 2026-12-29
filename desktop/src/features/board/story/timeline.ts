import type { Flow, Tone, Wire } from "@shared/board";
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
  start: number;
  end: number;
};
export type StatusLine = { part: string; text: string; tone: Tone; at: number };
export type Beat = {
  start: number;
  end: number;
  focus: Set<string>;
  moves: Move[];
  lines: StatusLine[];
};

/** Just enough for the camera to be on its way before something moves. */
const SETTLE = 0.3;
const WORDS_PER_SECOND = 4;
const BETWEEN_MOVES = 0.5;
const TRAVEL_SPEED = 320;
/** Time to take in how a step ended. */
const LINGER = 1.8;

const readingTime = (text: string) => text.trim().split(/\s+/).length / WORDS_PER_SECOND;

type Scene = { wires: Wire[]; paths: Record<string, WirePath> };

/**
 * Turns a story into times. The moves of a step start right away, one after another, so that a click is answered at
 * once. The step then stays until its words can be read too.
 */
export function buildTimeline(flow: Flow, { wires, paths }: Scene): Beat[] {
  const wireById = new Map(wires.map((w) => [w.id, w]));
  let clock = 0;
  return flow.steps.map((step) => {
    const start = clock;
    const first = start + SETTLE;
    const read = first + readingTime(`${step.title} ${step.text}`);
    let at = first;
    const moves = step.moves.flatMap((move): Move[] => {
      const wire = wireById.get(move.wire);
      const path = paths[move.wire];
      if (!wire || !path) return [];
      const [from, to] = move.back ? [wire.to, wire.from] : [wire.from, wire.to];
      const end = at + clamp(path.length / TRAVEL_SPEED, 1.2, 2.6);
      const timed = {
        wire: wire.id,
        back: !!move.back,
        label: move.label,
        tone: move.tone ?? "normal",
        from,
        to,
        start: at,
        end,
      };
      at = end + BETWEEN_MOVES;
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
    clock = Math.max(read, ...[...moves.map((m) => m.end), ...lines.map((l) => l.at)].map((t) => t + LINGER));
    return {
      start,
      end: clock,
      focus: new Set(step.focus),
      moves,
      lines,
    };
  });
}

/** No story: one endless, empty beat. */
export const RESTING_TIMELINE: Beat[] = [{ start: 0, end: Infinity, focus: new Set(), moves: [], lines: [] }];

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
