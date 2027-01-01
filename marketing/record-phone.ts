/**
 * Records a flow of a saved project, for phones, where the demo does not fit. It plays in the real app, in a window the
 * size of a phone, and the board moves along with what travels. Needs Chrome, ffmpeg and the built website:
 *
 *   npm run build -w marketing && npm run preview -w marketing
 *   bun marketing/record-phone.ts <address of the website> <id in projects.ts> <title of the flow>
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { wirePath } from "@/features/board/canvas/wire-path";
import { layoutBoard } from "@/features/board/layout";
import { buildTimeline } from "@/features/board/story/timeline";
import { boundingBox } from "@/lib/geometry";
import type { DemoData } from "./demo/data";

const WIDTH = 390;
const HEIGHT = 560;
const DENSITY = 2;
/** What the title bar and the player leave of the window. */
const FREE = { top: 60, bottom: HEIGHT - 215 };
/** So the camera is on its way before something moves. */
const AHEAD_S = 0.25;

const [site, project, title] = process.argv.slice(2);
if (!site || !project || !title) throw new Error("Give the address, the project and the title of the flow.");

const saved = fileURLToPath(new URL(`./public/data/${project}/`, import.meta.url));
const { board } = (JSON.parse(readFileSync(join(saved, "demo.json"), "utf8")) as DemoData).boards[0];
const flow = board.flows.find((one) => one.title === title);
if (!flow) throw new Error(`There is no such flow. There are: ${board.flows.map((f) => f.title).join(", ")}`);

const layout = layoutBoard(board);
const paths = Object.fromEntries(Object.entries(layout.wires).map(([id, points]) => [id, wirePath(points)]));
const timeline = buildTimeline(flow, { wires: board.wires, paths });
/** Where to look from when on: at both ends of what travels, or at the parts of a step in which nothing does. */
const looks = timeline.flatMap(({ start, focus, moves }) =>
  moves.length
    ? moves.map((move) => ({ at: move.start, parts: [move.from, move.to] }))
    : [{ at: start, parts: [...focus] }],
);
const boxes = looks.map(({ parts }) => boundingBox(parts.map((id) => layout.parts[id]).filter(Boolean)));

// Chrome records at the density of its window, so that of the page alone is not enough.
const browser = await chromium.launch({
  channel: "chrome",
  args: [`--force-device-scale-factor=${DENSITY}`],
});
const page = await browser.newPage({
  viewport: { width: WIDTH, height: HEIGHT },
  deviceScaleFactor: DENSITY,
  colorScheme: "dark",
});
await page.goto(new URL(`/demo/?see=${project}`, site).href);
await page.getByRole("tab", { name: "Flows" }).click();
await page.getByText(title).first().click();
await page.keyboard.press("Space");
await page.getByLabel("Hide panel").click();
await page.waitForTimeout(600);

/** Zooms and drags the board the way a person would, until the box fills the free space. */
const lookAt = (i: number) =>
  page.evaluate(
    ({ box, free, width }) => {
      const world = document.querySelector<HTMLElement>("main .origin-top-left")!;
      const canvas = world.parentElement!;
      const view = canvas.getBoundingClientRect();
      const memory = window as unknown as { aim?: { scale: number; x: number; y: number } };
      const matrix = new DOMMatrix(getComputedStyle(world).transform);
      const aim = memory.aim ?? { scale: matrix.a, x: matrix.e, y: matrix.f };
      const scale = Math.min(0.8, (width - 24) / box.w, (free.bottom - free.top) / (box.h + 40));
      const [midX, midY] = [view.width / 2, view.height / 2];
      canvas.dispatchEvent(
        new WheelEvent("wheel", {
          cancelable: true,
          metaKey: true,
          clientX: view.left + midX,
          clientY: view.top + midY,
          deltaY: -Math.log(scale / aim.scale) / 0.0018,
        }),
      );
      const zoomedX = midX - ((midX - aim.x) / aim.scale) * scale;
      const zoomedY = midY - ((midY - aim.y) / aim.scale) * scale;
      const x = width / 2 - view.left - (box.x + box.w / 2) * scale;
      const y = (free.top + free.bottom) / 2 - view.top - (box.y + box.h / 2) * scale;
      const drag = (type: string, clientX: number, clientY: number, buttons: number) =>
        canvas.dispatchEvent(
          new PointerEvent(type, { bubbles: true, pointerId: 9, clientX, clientY, buttons }),
        );
      drag("pointerdown", 0, 0, 1);
      drag("pointermove", x - zoomedX, y - zoomedY, 1);
      drag("pointerup", x - zoomedX, y - zoomedY, 0);
      memory.aim = { scale, x, y };
    },
    { box: boxes[i], free: FREE, width: WIDTH },
  );

await page.getByLabel(/^Step 1:/).click();
await page.waitForTimeout(200);
await lookAt(0);
await page.waitForTimeout(1000);

const frames = mkdtempSync(join(tmpdir(), "record-"));
const times: number[] = [];
const nameOf = (i: number) => `${String(i).padStart(5, "0")}.jpg`;
const chrome = await page.context().newCDPSession(page);
chrome.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  writeFileSync(join(frames, nameOf(times.length)), Buffer.from(data, "base64"));
  times.push(metadata.timestamp!);
  void chrome.send("Page.screencastFrameAck", { sessionId });
});
await chrome.send("Page.startScreencast", {
  format: "jpeg",
  quality: 92,
  maxWidth: WIDTH * DENSITY,
  maxHeight: HEIGHT * DENSITY,
});
// Not with a key: that would press the step that was clicked last.
await page.locator("section").getByLabel("Play", { exact: true }).click();
const began = performance.now();
// Playing shows the whole board again.
await page.evaluate(() => delete (window as { aim?: unknown }).aim);
await lookAt(0);
const until = (seconds: number) =>
  page.waitForTimeout(Math.max(0, seconds * 1000 - (performance.now() - began)));
for (let i = 1; i < looks.length; i++) {
  await until(looks[i].at - AHEAD_S);
  await lookAt(i);
}
await until(timeline[timeline.length - 1].end + 1);
await chrome.send("Page.stopScreencast");
await browser.close();

const list = times.map((time, i) => `file '${nameOf(i)}'\nduration ${(times[i + 1] ?? time + 0.5) - time}`);
writeFileSync(join(frames, "list.txt"), list.join("\n"));
const ffmpeg = (...args: string[]) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args]);
const video = join(saved, "flow.mp4");
ffmpeg(
  ...["-f", "concat", "-i", join(frames, "list.txt"), "-vf", "fps=30", "-c:v", "libx264", "-crf", "26"],
  ...["-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", video],
);
ffmpeg("-i", video, "-frames:v", "1", "-q:v", "4", join(saved, "flow.jpg"));
rmSync(frames, { recursive: true });
console.log(`${project}: ${Math.round(times[times.length - 1] - times[0])} seconds`);
