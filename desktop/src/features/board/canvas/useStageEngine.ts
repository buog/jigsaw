import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { StageEngine, type Scene, type Snapshot } from "./stage-engine";

export type CanvasHandle = {
  goTo(step: number): void;
  showAll(): void;
  lookAt(partIds: string[]): void;
  letGo(): void;
};

type Props = {
  ref: Ref<CanvasHandle>;
  /** A new scene starts a new engine, which carries on from the same camera. */
  scene: Scene;
  step: number;
  playing: boolean;
  /** Hides the packets. */
  quiet: boolean;
  /** Height covered by what floats at the bottom. */
  roomBelow: number;
  onStep(step: number): void;
  onEnd(): void;
};

const NOTHING: Snapshot = { beat: 0, active: [], lines: [], levels: [], lost: false };

/** Runs the canvas engine for as long as its elements are on screen, and gives what React has to draw. */
export function useStageEngine(props: Props) {
  const { ref, scene, playing, quiet, roomBelow } = props;
  const root = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<StageEngine>(null);
  const latest = useRef(props);
  const [snapshot, setSnapshot] = useState(NOTHING);

  useLayoutEffect(() => {
    latest.current = props;
  });

  useLayoutEffect(() => {
    const next = new StageEngine(
      { root: root.current!, world: world.current!, canvas: canvas.current! },
      scene,
      {
        onSnapshot: (s) => {
          setSnapshot(s);
          latest.current.onStep(s.beat);
        },
        onEnd: () => latest.current.onEnd(),
      },
      scene.story ? latest.current.step : 0,
      engine.current?.currentCamera,
    );
    next.setPlaying(latest.current.playing);
    engine.current = next;
    return () => next.dispose();
  }, [scene]);

  useEffect(() => {
    engine.current!.setPlaying(playing);
    engine.current!.setQuiet(quiet);
  }, [playing, quiet, scene]);

  useEffect(() => engine.current!.leaveRoomBelow(roomBelow), [roomBelow, scene]);

  useImperativeHandle(
    ref,
    () => ({
      goTo: (step) => engine.current?.goTo(step),
      showAll: () => engine.current?.showAll(),
      lookAt: (partIds) => engine.current?.lookAt(partIds),
      letGo: () => engine.current?.letGo(),
    }),
    [],
  );

  return { root, world, canvas, snapshot, showAll: () => engine.current?.showAll() };
}
