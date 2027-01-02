/**
 * Records the moving pictures in the README: the real app, as it runs in the demo on the website. Needs Chrome, ffmpeg
 * and the built website:
 *
 *   npm run build -w marketing && npm run preview -w marketing
 *   bun marketing/record-readme.ts <address of the website> [name of one picture]
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Locator, type Page } from "playwright-core";

const PROJECT = "supabase";
const WIDTH = 1000;
const HEIGHT = 640;
/** Chrome draws twice as many pixels, and the picture keeps some of them, so text stays sharp. */
const DENSITY = 2;
const PICTURE_WIDTH = 1400;
const FPS = 15;

const [site, only] = process.argv.slice(2);
if (!site) throw new Error("Give the address of the website.");

type Scene = { file: string; prepare?: (page: Page) => Promise<void>; play: (page: Page) => Promise<void> };

const wait = (page: Page, seconds: number) => page.waitForTimeout(seconds * 1000);

/** Moves there like a hand would, and clicks. */
async function click(page: Page, target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error("There is nothing to click.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 24 });
  await wait(page, 0.25);
  await page.mouse.down();
  await page.mouse.up();
}

const part = (page: Page, name: string) => page.locator("main").getByText(name, { exact: true }).first();

const scenes: Scene[] = [
  {
    file: "flow.gif",
    prepare: async (page) => {
      await page.getByRole("tab", { name: "Flows" }).click();
      await page.getByText("A customer uploads a picture").first().click();
      await page.keyboard.press("Space");
      await page.getByLabel("Hide panel").click();
      await page.getByLabel(/^Step 1:/).click();
    },
    play: async (page) => {
      await page.locator("section").getByLabel("Play", { exact: true }).click();
      await page
        .getByLabel(/^Step 5:/)
        .and(page.locator("[aria-current]"))
        .waitFor({ timeout: 60_000 });
      await wait(page, 6);
    },
  },
  {
    file: "inside.gif",
    play: async (page) => {
      await wait(page, 0.8);
      await click(page, part(page, "Auth"));
      await wait(page, 2);
      await page.keyboard.press("Meta+Enter");
      await wait(page, 4);
    },
  },
  {
    file: "ask.gif",
    prepare: (page) => page.getByLabel("Hide panel").click(),
    play: async (page) => {
      await wait(page, 0.5);
      await click(page, page.getByTitle("Ask (⌘K)"));
      await wait(page, 1);
      await click(page, page.getByRole("button", { name: "How does a new message reach every open app?" }));
      await wait(page, 9);
    },
  },
];

/** A recording of the page has no pointer in it, so we draw one. */
const addPointer = (page: Page) =>
  page.evaluate(() => {
    const pointer = document.createElement("div");
    pointer.innerHTML =
      '<svg width="20" height="20" viewBox="0 0 20 20"><path d="M3 2v14l4-3.6 2.6 5.6 2.4-1.1-2.6-5.5H15z" fill="#000" stroke="#fff" stroke-width="1.2"/></svg>';
    pointer.style.cssText = "position:fixed;left:-40px;top:0;z-index:9999;pointer-events:none";
    document.body.append(pointer);
    addEventListener(
      "pointermove",
      (e) => {
        if (!e.isTrusted) return;
        pointer.style.left = `${e.clientX - 3}px`;
        pointer.style.top = `${e.clientY - 2}px`;
      },
      true,
    );
  });

async function record({ file, prepare, play }: Scene) {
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
  await page.goto(new URL(`/demo/?see=${PROJECT}`, site).href);
  await wait(page, 1.5);
  await prepare?.(page);
  await addPointer(page);
  await wait(page, 0.6);

  const frames = mkdtempSync(join(tmpdir(), "record-"));
  const times: number[] = [];
  const nameOf = (i: number) => `${String(i).padStart(5, "0")}.png`;
  const chrome = await page.context().newCDPSession(page);
  chrome.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
    writeFileSync(join(frames, nameOf(times.length)), Buffer.from(data, "base64"));
    times.push(metadata.timestamp!);
    void chrome.send("Page.screencastFrameAck", { sessionId });
  });
  await chrome.send("Page.startScreencast", {
    format: "png",
    maxWidth: WIDTH * DENSITY,
    maxHeight: HEIGHT * DENSITY,
  });
  const began = Date.now() / 1000;
  await play(page);
  const ended = Date.now() / 1000;
  await chrome.send("Page.stopScreencast");
  await browser.close();

  // Nothing is sent while nothing moves, so the last picture stays until the scene is over.
  const until = (i: number) => times[i + 1] ?? Math.max(ended, times[i] + 0.1);
  const list = times.map((time, i) => `file '${nameOf(i)}'\nduration ${until(i) - time}`);
  writeFileSync(join(frames, "list.txt"), `${list.join("\n")}\nfile '${nameOf(times.length - 1)}'`);
  const picture = fileURLToPath(new URL(`../docs/images/${file}`, import.meta.url));
  const size = `fps=${FPS},scale=${PICTURE_WIDTH}:-1:flags=lanczos`;
  execFileSync("ffmpeg", [
    ...["-y", "-loglevel", "error", "-f", "concat", "-i", join(frames, "list.txt"), "-filter_complex"],
    `${size},split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,
    picture,
  ]);
  rmSync(frames, { recursive: true });
  console.log(`${file}: ${Math.round(ended - began)} seconds`);
}

for (const scene of scenes) if (!only || scene.file === only) await record(scene);
