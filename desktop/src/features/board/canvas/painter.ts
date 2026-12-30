import type { Tone } from "@shared/board";
import { clamp, easeInOut, progress, type Point } from "@/lib/geometry";
import type { Move } from "../story/timeline";
import { pointAlong, type WirePath } from "./wire-path";

const LABEL_FONT = "500 12px -apple-system, BlinkMacSystemFont, system-ui, sans-serif";
const LABEL_HEIGHT = 23;
const LABEL_PADDING = 8;
const LABEL_OFFSET = 32;
const EDGE = 6;
/** As wide as a box on a card. */
const BOX = 11;
const TAIL_PIECES = 14;
const MAX_TAIL = 110;
/** A packet lingers this much of its travel time after arriving. */
const LINGER = 0.25;

export type Theme = Record<Tone, string> & { label: string; labelBorder: string; labelText: string };
export type Paint = {
  context: CanvasRenderingContext2D;
  theme: Theme;
  origin: Point;
  scale: number;
  width: number;
};

export function readTheme(element: Element): Theme {
  const css = getComputedStyle(element);
  const color = (name: string) => css.getPropertyValue(name).trim();
  return {
    normal: color("--signal"),
    good: color("--good"),
    bad: color("--bad"),
    label: color("--popover"),
    labelBorder: color("--input"),
    labelText: color("--foreground"),
  };
}

const toScreen = ({ origin, scale }: Paint, [x, y]: Point): Point => [
  x * scale + origin[0],
  y * scale + origin[1],
];

function dot(context: CanvasRenderingContext2D, [x, y]: Point, radius: number) {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  context.fill();
}

/** Looks like the boxes on a card, since it becomes one. */
function box(context: CanvasRenderingContext2D, [x, y]: Point, size: number) {
  context.beginPath();
  context.roundRect(x - size / 2, y - size / 2, size, size, size * 0.32);
  context.fill();
}

/** A small dot showing which way a wire flows. `k` runs from 0 to 1. */
export function paintPulse(paint: Paint, path: WirePath, k: number, opacity = 1) {
  const { context, theme, scale } = paint;
  context.fillStyle = theme.normal;
  context.globalAlpha = Math.min(1, k * 8, (1 - k) * 8) * 0.9 * opacity;
  dot(context, toScreen(paint, pointAlong(path, k * path.length)), Math.max(2, 3 * scale));
  context.globalAlpha = 1;
}

/** Everything that travels in one move. The first one says what it is. */
export function paintMove(paint: Paint, path: WirePath, move: Move, time: number) {
  const travel = move.end - move.leaves[move.leaves.length - 1];
  for (const [i, leaves] of move.leaves.entries())
    paintPacket(paint, path, move, (time - leaves) / travel, !i);
}

/** A packet with a tail, and what it carries written above it. `k` runs from 0 to 1. */
function paintPacket(paint: Paint, path: WirePath, move: Move, k: number, labelled: boolean) {
  if (k <= 0 || k >= 1 + LINGER) return;
  const { context, theme, scale } = paint;
  const opacity = 1 - progress(k, 1, 1 + LINGER);
  const head = easeInOut(clamp(k)) * path.length;
  const at = (travelled: number) =>
    toScreen(paint, pointAlong(path, move.back ? path.length - travelled : travelled));

  context.strokeStyle = context.fillStyle = theme[move.tone];
  context.lineCap = "round";
  context.lineWidth = Math.max(1.5, 2 * scale);
  const piece = Math.min(MAX_TAIL, path.length * 0.6) / TAIL_PIECES;
  for (let i = 0; i < TAIL_PIECES && head - piece * i > 0; i++) {
    context.globalAlpha = opacity * (1 - i / TAIL_PIECES) ** 1.6;
    context.beginPath();
    context.moveTo(...at(Math.max(0, head - piece * (i + 1))));
    context.lineTo(...at(head - piece * i));
    context.stroke();
  }

  context.globalAlpha = opacity;
  const position = at(head);
  if (move.boxed) box(context, position, Math.max(8, BOX * scale));
  else dot(context, position, 4);
  if (labelled) paintLabel(paint, position, move.label);
  context.globalAlpha = 1;
}

/** Drawn at reading size whatever the zoom, and kept on screen. */
function paintLabel({ context, theme, width }: Paint, [x, y]: Point, text: string) {
  context.font = LABEL_FONT;
  const w = context.measureText(text).width + 2 * LABEL_PADDING;
  const left = clamp(x - w / 2, EDGE, Math.max(EDGE, width - w - EDGE));
  const above = y - LABEL_OFFSET;
  const top = above < EDGE ? y + 12 : above;
  context.fillStyle = theme.label;
  context.beginPath();
  context.roundRect(left, top, w, LABEL_HEIGHT, 6);
  context.fill();
  context.strokeStyle = theme.labelBorder;
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = theme.labelText;
  context.textBaseline = "middle";
  context.fillText(text, left + LABEL_PADDING, top + LABEL_HEIGHT / 2 + 0.5);
}
