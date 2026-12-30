import { boundingBox, clamp, type Box } from "@/lib/geometry";
import type { Layout } from "../layout";
import { activeParts, beatAt, levelAt, RESTING_TIMELINE, type Beat } from "../story/timeline";
import { blendCameras, fitCamera, refitCamera, screenOrigin, type Camera, type Viewport } from "./camera";
import { attachPanZoom } from "./pan-zoom";
import { paintMove, paintPulse, readTheme, type Theme } from "./painter";
import type { WirePath } from "./wire-path";

const BOTTOM_CLEARANCE = 28;
const FOCUS_PADDING = 60;
/** Inside a part, leave this much room so the neighbours outside peek in. */
const PEEK = 98;
const OUTSIDE_PULSE_OPACITY = 0.35;
const CAMERA_FOLLOW = 0.16;
const GLIDE_FRAMES = 40;
const PULSE_SPEED = 260;
const PULSE_EVERY = 0.7;
/** After a pause, such as a covered window, carry on instead of jumping ahead. */
const LONGEST_FRAME = 0.3;

/** Stops just short of the end, so the last step stays the current one. */
const END_MARGIN = 0.001;

export type Scene = {
  layout: Layout;
  /** Room at the top for the controls that float there. */
  top: number;
  paths: Record<string, WirePath>;
  story: Beat[] | null;
  /** The boards around this one, nearest first. */
  surroundings: { box: Box; paths: Record<string, WirePath> }[];
};
type Pulse = { path: WirePath; opacity: number; startedAt: number };
/** What React has to draw. Only reported when it changes. */
export type Snapshot = {
  beat: number;
  active: string[];
  lines: number[];
  /** How many boxes are full, for each level of the step. */ levels: number[];
};
type Elements = { root: HTMLElement; world: HTMLElement; canvas: HTMLCanvasElement };
type Events = { onSnapshot(s: Snapshot): void; onEnd(): void };

/**
 * Runs the canvas: the camera, the clock and the moving packets, every frame and outside React.
 * The cards themselves are React; this only moves the layer they sit on.
 */
export class StageEngine {
  /** While something is highlighted, packets would only distract. */
  quiet = false;

  private playing = false;
  private time = 0;
  private camera: Camera;
  /** Where the person or a command sent the camera. Null means the whole board. */
  private target: Camera | null = null;
  /** The parts it was sent to, to find them again when there is less room. */
  private lookingAt: string[] = [];
  /** Where the person moved it, to go back there when there is room again. */
  private byHand: { camera: Camera; view: Viewport } | null = null;
  private glide = GLIDE_FRAMES;
  private view: Viewport;
  private theme: Theme;
  private pulses: Pulse[] = [];
  private nextPulse = 0;
  private lastSnapshot = "";
  private frame = 0;
  private lastFrame = performance.now();
  private readonly timeline: Beat[];
  private readonly pulsePaths: Omit<Pulse, "startedAt">[];
  /** What the camera shows when nothing else is asked for. */
  private readonly home: Box;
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
    cancelAnimationFrame(this.frame);
    this.cleanup.forEach((stop) => stop());
  }

  /** Playing a story that has ended starts it again. */
  setPlaying(playing: boolean) {
    if (playing && !this.playing && this.time >= this.total - END_MARGIN) this.time = 0;
    this.playing = playing;
  }

  private get total() {
    return this.timeline[this.timeline.length - 1].end;
  }

  /** Keeps the board clear of something that floats over its bottom edge. */
  leaveRoomBelow(height: number) {
    const bottom = Math.max(BOTTOM_CLEARANCE, height);
    if (bottom === this.view.bottom) return;
    this.view = { ...this.view, bottom };
    this.glide = GLIDE_FRAMES;
    if (!this.byHand) return this.lookAt(this.lookingAt);
    const { camera, view } = this.byHand;
    this.target = bottom <= view.bottom ? camera : refitCamera(camera, view, this.view, this.home);
  }

  /** Moves the story to the start of a step. */
  goTo(step: number) {
    this.time = this.restingTime(clamp(step, 0, this.timeline.length - 1));
  }

  /** Shows the whole board again. */
  showAll() {
    this.target = null;
    this.lookingAt = [];
    this.byHand = null;
    this.glide = GLIDE_FRAMES;
  }

  lookAt(partIds: string[]) {
    const boxes = partIds.map((id) => this.scene.layout.parts[id]).filter(Boolean);
    if (!boxes.length) return;
    this.target = this.fit(boundingBox(boxes, FOCUS_PADDING));
    this.lookingAt = partIds;
    this.byHand = null;
  }

  private listen() {
    const { root } = this.elements;
    const resize = new ResizeObserver(() => {
      this.measure();
      this.glide = GLIDE_FRAMES;
      // Measuring clears the canvas, so draw again before the window shows it empty.
      this.paint(this.timeline[beatAt(this.timeline, this.time)], performance.now() / 1000);
    });
    resize.observe(root);
    const recolor = () => (this.theme = readTheme(root));
    this.dark.addEventListener("change", recolor);
    this.cleanup.push(
      () => resize.disconnect(),
      () => this.dark.removeEventListener("change", recolor),
      attachPanZoom(root, {
        getCamera: () => this.target ?? this.camera,
        setCamera: (camera) => {
          this.target = camera;
          this.lookingAt = [];
          this.byHand = { camera, view: this.view };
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

  private tick = (now: number) => {
    const elapsed = Math.min(LONGEST_FRAME, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    if (this.playing && this.scene.story) this.advance(elapsed);
    const beat = beatAt(this.timeline, this.time);
    this.moveCamera();
    this.paint(this.timeline[beat], now / 1000);
    this.report(beat);
    this.frame = requestAnimationFrame(this.tick);
  };

  private advance(elapsed: number) {
    this.time += elapsed;
    if (this.time < this.total) return;
    this.time = this.total - END_MARGIN;
    this.playing = false;
    this.events.onEnd();
  }

  private moveCamera() {
    const goal = this.target ?? this.fit(this.home);
    const smooth = (this.target || this.glide > 0) && !this.calm.matches;
    this.camera = smooth ? blendCameras(this.camera, goal, CAMERA_FOLLOW) : goal;
    if (this.glide > 0) this.glide--;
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
    if (now > this.nextPulse && this.pulsePaths.length) {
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
    };
    const key = JSON.stringify(snapshot);
    if (key === this.lastSnapshot) return;
    this.lastSnapshot = key;
    this.events.onSnapshot(snapshot);
  }
}

const pulseProgress = ({ path, startedAt }: Pulse, now: number) =>
  ((now - startedAt) * PULSE_SPEED) / path.length;
