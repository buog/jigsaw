import { boundingBox, clamp, type Box } from "@/lib/geometry";
import type { Layout } from "../layout";
import { activeParts, beatAt, levelAt, RESTING_TIMELINE, type Beat } from "../story/timeline";
import {
  blendCameras,
  bringIntoView,
  fitCamera,
  outOfSight,
  refitCamera,
  sameCamera,
  screenOrigin,
  type Camera,
  type Viewport,
} from "./camera";
import { attachPanZoom } from "./pan-zoom";
import { paintMove, paintPulse, readTheme, type Theme } from "./painter";
import type { WirePath } from "./wire-path";

const BOTTOM_CLEARANCE = 28;
const FOCUS_PADDING = 60;
/** Inside a part, leave this much room so the neighbours outside peek in. */
const PEEK = 98;
const OUTSIDE_PULSE_OPACITY = 0.35;
const CAMERA_FOLLOW = 0.16;
/** While someone scrolls or pinches. Slower than this feels like the board lags behind. */
const DIRECT_FOLLOW = 0.6;
const GLIDE_FRAMES = 40;
const PULSE_SPEED = 260;
const PULSE_EVERY = 0.7;
/** After a pause, such as a covered window, carry on instead of jumping ahead. */
const LONGEST_FRAME = 0.3;

/** When nobody has touched anything for this long, the traffic at rest stops, and the computer can rest too. */
const TRAFFIC_MS = 60_000;

/** Stops just short of the end, so the last step stays the current one. */
const END_MARGIN = 0.001;

const TOUCHES = ["pointermove", "pointerdown", "wheel", "keydown"] as const;

export type Scene = {
  layout: Layout;
  /** Room at the top for the controls that float there. */
  top: number;
  paths: Record<string, WirePath>;
  story: Beat[] | null;
  /** The boards around this one, nearest first. */
  surroundings: { box: Box; paths: Record<string, WirePath> }[];
};
type HandPlace = { camera: Camera; view: Viewport };
type Pulse = { path: WirePath; opacity: number; startedAt: number };
/** What React has to draw. Only reported when it changes. */
export type Snapshot = {
  beat: number;
  active: string[];
  lines: number[];
  /** How many boxes are full, for each level of the step. */ levels: number[];
  /** Whether the board was moved out of sight. */
  lost: boolean;
};
type Elements = { root: HTMLElement; world: HTMLElement; canvas: HTMLCanvasElement };
type Events = { onSnapshot(s: Snapshot): void; onEnd(): void };

/**
 * Runs the canvas: the camera, the clock and the moving packets, outside React. It draws every frame while something
 * moves, and sleeps when nothing does.
 * The cards themselves are React; this only moves the layer they sit on.
 */
export class StageEngine {
  private quiet = false;
  private playing = false;
  private time = 0;
  private camera: Camera;
  /** Where the person or a command sent the camera. Null means the whole board. */
  private target: Camera | null = null;
  /** The parts it was sent to, to find them again when there is less room. */
  private lookingAt: string[] = [];
  /** Where the person moved it, to go back there when there is room again. */
  private byHand: HandPlace | null = null;
  /** Set once it moved to show parts: where to go when they are let go of. Without a place, that is the whole board. */
  private wayBack: { byHand: HandPlace | null } | null = null;
  private direct = false;
  /** Whether the camera is where it was going. */
  private arrived = false;
  private glide = GLIDE_FRAMES;
  private view: Viewport;
  private theme: Theme;
  private pulses: Pulse[] = [];
  private nextPulse = 0;
  private lastSnapshot = "";
  /** The next frame, or 0 while it sleeps. */
  private frame = 0;
  private disposed = false;
  private touchedAt = performance.now();
  private lastFrame = performance.now();
  private readonly timeline: Beat[];
  private readonly pulsePaths: Omit<Pulse, "startedAt">[];
  /** What the camera shows when nothing else is asked for. */
  private readonly home: Box;
  /** Everything there is to see, with the boards outside. */
  private readonly everything: Box;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly dark = matchMedia("(prefers-color-scheme: dark)");
  private readonly cleanup: (() => void)[] = [];

  constructor(
    private readonly elements: Elements,
    private readonly scene: Scene,
    private readonly events: Events,
    /** The step to start from. */
    step: number,
    camera?: Camera,
  ) {
    const { layout, paths, surroundings } = scene;
    this.home = surroundings.length ? boundingBox([layout], PEEK) : layout;
    this.everything = boundingBox([layout, ...surroundings.map(({ box }) => box)]);
    this.timeline = scene.story ?? RESTING_TIMELINE;
    this.pulsePaths = [
      ...Object.values(paths).map((path) => ({ path, opacity: 1 })),
      ...surroundings.flatMap((s) =>
        Object.values(s.paths).map((path) => ({ path, opacity: OUTSIDE_PULSE_OPACITY })),
      ),
    ];
    this.view = { width: 1, height: 1, top: scene.top, bottom: BOTTOM_CLEARANCE };
    this.theme = readTheme(elements.root);
    this.time = this.restingTime(step);
    this.measure();
    this.camera = camera ?? this.fit(surroundings[0]?.box ?? this.home); // Inside a part, start outside and move in.
    this.listen();
    this.tick(performance.now());
  }

  get currentCamera() {
    return this.camera;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.cleanup.forEach((stop) => stop());
  }

  /** Playing a story that has ended starts it again. */
  setPlaying(playing: boolean) {
    if (playing && !this.playing && this.time >= this.total - END_MARGIN) this.time = 0;
    this.playing = playing;
    this.wake();
  }

  /** While something is highlighted, packets would only distract. */
  setQuiet(quiet: boolean) {
    this.quiet = quiet;
    this.wake();
  }

  private get total() {
    return this.timeline[this.timeline.length - 1].end;
  }

  /** Keeps the board clear of something that floats over its bottom edge. */
  leaveRoomBelow(height: number) {
    const bottom = Math.max(BOTTOM_CLEARANCE, height);
    if (bottom === this.view.bottom) return;
    this.view = { ...this.view, bottom };
    this.startGlide();
    if (this.byHand) this.target = this.placeByHand(this.byHand);
    else if (this.wayBack) this.target = this.closeUp(this.boxesOf(this.lookingAt));
    else this.lookAt(this.lookingAt);
  }

  /** Where someone moved the camera, or the same part of the board if there is less room now. */
  private placeByHand({ camera, view }: HandPlace) {
    return this.view.bottom <= view.bottom ? camera : refitCamera(camera, view, this.view, this.home);
  }

  /** Moves the story to the start of a step. */
  goTo(step: number) {
    this.time = this.restingTime(clamp(step, 0, this.timeline.length - 1));
    this.wake();
  }

  /** Shows the whole board again. */
  showAll() {
    this.target = null;
    this.lookingAt = [];
    this.byHand = null;
    this.wayBack = null;
    this.startGlide();
  }

  /** Makes sure these parts can be seen and read. Stays where it is if they already can. */
  lookAt(partIds: string[]) {
    const boxes = this.boxesOf(partIds);
    if (!boxes.length) return;
    this.lookingAt = partIds;
    const now = this.goal;
    const next = bringIntoView(now, boundingBox(boxes), this.view, this.closeUp(boxes));
    if (next === now) return;
    this.wayBack ??= { byHand: this.byHand };
    this.byHand = null;
    this.target = next;
    this.startGlide();
  }

  /** Goes back to where it was before it moved to show parts. Stays if it did not, or was moved by hand since. */
  letGo() {
    this.lookingAt = [];
    if (!this.wayBack) return;
    this.byHand = this.wayBack.byHand;
    this.wayBack = null;
    this.target = this.byHand && this.placeByHand(this.byHand);
    this.startGlide();
  }

  /** Where the camera is, or is on its way to. */
  private get goal() {
    return this.target ?? this.fit(this.home);
  }

  private boxesOf = (partIds: string[]) => partIds.map((id) => this.scene.layout.parts[id]).filter(Boolean);

  private closeUp = (boxes: Box[]) => this.fit(boundingBox(boxes, FOCUS_PADDING));

  private startGlide() {
    this.glide = GLIDE_FRAMES;
    this.direct = false;
    this.wake();
  }

  private listen() {
    const { root } = this.elements;
    const resize = new ResizeObserver(() => {
      this.measure();
      this.glide = GLIDE_FRAMES;
      // Measuring clears the canvas, so draw again before the window shows it empty.
      this.paint(this.timeline[beatAt(this.timeline, this.time)], performance.now() / 1000);
      this.wake();
    });
    resize.observe(root);
    const recolor = () => {
      this.theme = readTheme(root);
      this.wake();
    };
    this.dark.addEventListener("change", recolor);
    const calm = () => this.wake();
    this.calm.addEventListener("change", calm);
    const touch = () => {
      const rested = !this.hasTraffic;
      this.touchedAt = performance.now();
      if (rested) this.wake();
    };
    for (const type of TOUCHES) addEventListener(type, touch, { capture: true, passive: true });
    this.cleanup.push(
      () => resize.disconnect(),
      () => this.dark.removeEventListener("change", recolor),
      () => this.calm.removeEventListener("change", calm),
      () => TOUCHES.forEach((type) => removeEventListener(type, touch, { capture: true })),
      attachPanZoom(root, {
        getCamera: () => this.target ?? this.camera,
        setCamera: (camera, direct = false) => {
          this.target = camera;
          this.direct = direct;
          this.wayBack = null;
          this.lookingAt = [];
          this.byHand = { camera, view: this.view };
          this.wake();
        },
      }),
    );
  }

  private measure() {
    const { root, canvas } = this.elements;
    const density = Math.min(2, devicePixelRatio || 1);
    this.view = {
      ...this.view,
      width: Math.max(1, root.clientWidth),
      height: Math.max(1, root.clientHeight),
    };
    canvas.width = this.view.width * density;
    canvas.height = this.view.height * density;
    canvas.getContext("2d")!.setTransform(density, 0, 0, density, 0, 0);
  }

  private fit = (box: Box) => fitCamera(box, this.view);

  /** With reduced motion, show how a step ends instead of playing it. */
  private restingTime(beat: number) {
    const { start, end } = this.timeline[beat];
    return this.calm.matches && this.scene.story ? end - 0.05 : start;
  }

  /** Starts drawing again, if it slept. */
  private wake() {
    if (this.frame || this.disposed) return;
    this.lastFrame = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  /** Whether packets travel while nothing is being told. */
  private get hasTraffic() {
    return (
      !this.scene.story &&
      !this.quiet &&
      !this.calm.matches &&
      this.pulsePaths.length > 0 &&
      performance.now() - this.touchedAt < TRAFFIC_MS
    );
  }

  /** Whether the next frame would look different from this one. */
  private get moves() {
    const travels = !this.quiet && this.pulses.length > 0;
    return this.playing || !this.arrived || travels || this.hasTraffic;
  }

  private tick = (now: number) => {
    this.frame = 0;
    const elapsed = Math.min(LONGEST_FRAME, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (this.playing && this.scene.story) this.advance(elapsed);
    const beat = beatAt(this.timeline, this.time);
    this.moveCamera();
    this.paint(this.timeline[beat], now / 1000);
    this.report(beat);
    if (this.moves) this.frame = requestAnimationFrame(this.tick);
  };

  private advance(elapsed: number) {
    this.time += elapsed;
    if (this.time < this.total) return;
    this.time = this.total - END_MARGIN;
    this.playing = false;
    this.events.onEnd();
  }

  private moveCamera() {
    const { goal } = this;
    // Each frame covers part of what is left, so it would never quite arrive by itself.
    const smooth =
      (this.target || this.glide > 0) && !this.calm.matches && !sameCamera(this.camera, goal, this.view);
    this.arrived = !smooth;
    this.camera = smooth
      ? blendCameras(this.camera, goal, this.direct ? DIRECT_FOLLOW : CAMERA_FOLLOW)
      : goal;
    this.glide = this.arrived ? 0 : Math.max(0, this.glide - 1);
    const [x, y] = screenOrigin(this.camera, this.view);
    this.elements.world.style.transform = `translate(${x}px,${y}px) scale(${this.camera.scale})`;
  }

  private paint(beat: Beat, now: number) {
    const context = this.elements.canvas.getContext("2d")!;
    const { width, height } = this.view;
    context.clearRect(0, 0, width, height);
    if (this.quiet) return;
    const paint = {
      context,
      theme: this.theme,
      origin: screenOrigin(this.camera, this.view),
      scale: this.camera.scale,
      width,
    };
    if (this.scene.story)
      for (const move of beat.moves) paintMove(paint, this.scene.paths[move.wire], move, this.time);
    else if (!this.calm.matches) {
      this.updatePulses(now);
      for (const pulse of this.pulses)
        paintPulse(paint, pulse.path, pulseProgress(pulse, now), pulse.opacity);
    }
  }

  /** At rest, a little traffic shows which way things flow. */
  private updatePulses(now: number) {
    if (now > this.nextPulse && this.hasTraffic) {
      const pick = Math.floor(Math.random() * this.pulsePaths.length);
      this.pulses.push({ ...this.pulsePaths[pick], startedAt: now });
      this.nextPulse = now + PULSE_EVERY;
    }
    this.pulses = this.pulses.filter((pulse) => pulseProgress(pulse, now) < 1);
  }

  private report(index: number) {
    const beat = this.timeline[index];
    const snapshot: Snapshot = {
      beat: index,
      active: [...activeParts(beat, this.time)],
      lines: beat.lines.flatMap((line, i) => (this.time >= line.at ? i : [])),
      levels: beat.levels.map((level) => levelAt(level, this.time)),
      lost: !!this.target && outOfSight(this.target, this.everything, this.view),
    };
    const key = JSON.stringify(snapshot);
    if (key === this.lastSnapshot) return;
    this.lastSnapshot = key;
    this.events.onSnapshot(snapshot);
  }
}

const pulseProgress = ({ path, startedAt }: Pulse, now: number) =>
  ((now - startedAt) * PULSE_SPEED) / path.length;
