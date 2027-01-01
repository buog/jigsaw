import type { Board, Part } from "@shared/board";
import type { Box, Point } from "@/lib/geometry";
import { layoutBoard } from "../board/layout";
import { wirePath } from "../board/canvas/wire-path";

const FONT = "-apple-system, BlinkMacSystemFont, system-ui, sans-serif";
const MARGIN = 48;
const HEADER = 64;
const FOOTER = 32;
/** Sharp on any screen, unless the board is so large that the picture would be hard to send. */
const SHARPNESS = 2;
const MAX_PIXELS = 30_000_000;
const MAX_SIDE = 12_000;
const ICON = 18;
const ARROW = 7;

type Colours = Record<
  "background" | "foreground" | "muted-foreground" | "card" | "border" | "wire" | "zone",
  string
>;
type Context = CanvasRenderingContext2D;
/** The icon of a part, if it has one. */
export type Icons = Record<string, CanvasImageSource>;

/** Paints a whole board at rest, with nothing chosen. Looks like the board on screen, which is made of other things. */
export function paintBoard(board: Board, icons: Icons, colours: Colours): HTMLCanvasElement {
  const layout = layoutBoard(board);
  const width = layout.w + 2 * MARGIN;
  const height = layout.h + 2 * MARGIN + HEADER + FOOTER;
  const scale = Math.min(
    SHARPNESS,
    MAX_SIDE / Math.max(width, height),
    Math.sqrt(MAX_PIXELS / (width * height)),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d")!;
  context.scale(scale, scale);
  context.fillStyle = colours.background;
  context.fillRect(0, 0, width, height);

  write(
    context,
    board.name,
    [MARGIN, MARGIN + 18],
    `600 24px ${FONT}`,
    colours.foreground,
    width - 2 * MARGIN,
  );
  const note = "Open this picture in Jigsaw to look around";
  write(
    context,
    note,
    [MARGIN, height - MARGIN / 2 - 8],
    `400 12px ${FONT}`,
    colours["muted-foreground"],
    width,
  );

  context.translate(MARGIN - layout.x, MARGIN + HEADER - layout.y);
  for (const { id, label } of board.groups) {
    const box = layout.groups[id];
    if (!box) continue;
    rounded(context, box, 16);
    context.fillStyle = colours.zone;
    context.fill();
    write(
      context,
      label,
      [box.x + 28, box.y + 22],
      `400 13px ${FONT}`,
      colours["muted-foreground"],
      box.w - 56,
    );
  }
  for (const corners of Object.values(layout.wires)) paintWire(context, corners, colours.wire);
  for (const part of board.parts) paintCard(context, part, layout.parts[part.id], icons[part.id], colours);
  return canvas;
}

function paintWire(context: Context, corners: Point[], colour: string) {
  context.strokeStyle = context.fillStyle = colour;
  context.lineWidth = 1.5;
  context.stroke(new Path2D(wirePath(corners).d));
  const [from, to] = corners.slice(-2);
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const back = (turn: number): Point => [
    to[0] - ARROW * Math.cos(angle + turn),
    to[1] - ARROW * Math.sin(angle + turn),
  ];
  context.beginPath();
  context.moveTo(...to);
  context.lineTo(...back(0.5));
  context.lineTo(...back(-0.5));
  context.fill();
}

function paintCard(
  context: Context,
  part: Part,
  box: Box,
  icon: CanvasImageSource | undefined,
  colours: Colours,
) {
  rounded(context, box, 8);
  context.fillStyle = colours.card;
  context.fill();
  context.strokeStyle = colours.border;
  context.lineWidth = 1;
  context.stroke();
  const middle = box.y + box.h / 2;
  if (icon) context.drawImage(icon, box.x + 14, middle - ICON / 2, ICON, ICON);
  const left = box.x + 14 + ICON + 12;
  const room = box.x + box.w - 14 - left;
  context.font = `400 12px ${FONT}`;
  const lines = wrap((text) => context.measureText(text).width, part.short ?? part.tech ?? "", room, 2);
  const top = middle - (20 + 16 * lines.length) / 2;
  write(context, part.name, [left, top + 10], `500 15px ${FONT}`, colours.foreground, room);
  lines.forEach((line, i) =>
    write(context, line, [left, top + 28 + 16 * i], `400 12px ${FONT}`, colours["muted-foreground"], room),
  );
}

function rounded(context: Context, { x, y, w, h }: Box, radius: number) {
  context.beginPath();
  context.roundRect(x, y, w, h, radius);
}

/** One line of text, centred on a height, cut short if there is no room. */
function write(context: Context, text: string, [x, y]: Point, font: string, colour: string, room: number) {
  context.font = font;
  context.fillStyle = colour;
  context.textBaseline = "middle";
  context.fillText(
    cut((some) => context.measureText(some).width, text, room),
    x,
    y,
  );
}

type Measure = (text: string) => number;

function cut(measure: Measure, text: string, room: number) {
  if (measure(text) <= room) return text;
  let end = text.length;
  while (end > 0 && measure(`${text.slice(0, end).trimEnd()}…`) > room) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}

/** Breaks a text between words. What does not fit on the last line is cut there. */
export function wrap(measure: Measure, text: string, room: number, most: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && (lines.length === most || measure(`${last} ${word}`) <= room))
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.map((line) => cut(measure, line, room));
}

/** The colours the app has now, light or dark. */
export function coloursNow(): Colours {
  const css = getComputedStyle(document.documentElement);
  const colour = (name: string) => css.getPropertyValue(`--${name}`).trim();
  return {
    background: colour("background"),
    foreground: colour("foreground"),
    "muted-foreground": colour("muted-foreground"),
    card: colour("card"),
    border: colour("border"),
    wire: colour("wire"),
    zone: colour("zone"),
  };
}
