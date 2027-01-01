import { useMemo, type Ref } from "react";
import type { Board, Flow, Part } from "@shared/board";
import type { Difference } from "@shared/explanation";
import type { OuterBoard } from "@shared/protocol";
import { Button } from "@/components/ui/button";
import type { Point } from "@/lib/geometry";
import { layoutBoard, surround } from "../layout";
import { findPart, neighboursOf } from "../model";
import { buildTimeline } from "../story/timeline";
import { boxStyle } from "./box-style";
import { GroupZone } from "./GroupZone";
import { TableCard } from "./TableCard";
import { PartCard } from "./PartCard";
import type { Scene } from "./stage-engine";
import { SurroundingBoard } from "./SurroundingBoard";
import { useCanvasClicks } from "./useCanvasClicks";
import { useStageEngine, type CanvasHandle } from "./useStageEngine";
import { WireLayer } from "./WireLayer";
import { wirePath } from "./wire-path";

export type { CanvasHandle } from "./useStageEngine";

/** Room above the board, as below it. */
const TOP = 28;

type Props = {
  ref: Ref<CanvasHandle>;
  board: Board;
  /** The boards this one is inside of, nearest first. */
  outer: OuterBoard[];
  /** The flow being told. Without one, the board is at rest. */
  told?: Flow;
  step: number;
  playing: boolean;
  /** Height covered by what floats at the bottom. */
  roomBelow: number;
  selected: string | null;
  /** The group that is explained. */
  group: string | null;
  highlighted: string[];
  /** Parts whose insides are already drawn. */
  drawnInside: string[];
  drawingInside: string[];
  /** Parts whose code changed since the last visit. */
  changed: string[];
  /** What the change being looked at did to parts. */
  differences: Difference[];
  canOpen(part: Part): boolean;
  onSelect(partId: string): void;
  onSelectGroup(groupId: string): void;
  onOpen(partId: string): void;
  /** Stops the drawing of the inside of a part. */
  onStop(partId: string): void;
  /** Go out this many levels, to the part that was clicked there. */
  onLeave(levels: number, part: string): void;
  /** Empty space was clicked, in the open panel or outside it. */
  onClickAway(outside: boolean): void;
  onStep(step: number): void;
  onEnd(): void;
};

/** The board itself: cards, wires and moving packets, with the boards outside it around the edges. */
export function BoardCanvas(props: Props) {
  const { board, outer, told, selected, highlighted, drawnInside, drawingInside } = props;
  const { canOpen, onSelect, onOpen, onLeave } = props;

  const layout = useMemo(() => layoutBoard(board), [board]);
  const paths = useMemo(() => toPaths(layout.wires), [layout]);
  const surroundings = useMemo(
    () => surround(layout, outer).map((s) => ({ ...s, box: s.layout, paths: toPaths(s.layout.wires) })),
    [layout, outer],
  );
  const story = useMemo(
    () => (told ? buildTimeline(told, { wires: board.wires, paths }) : null),
    [told, board, paths],
  );
  const scene = useMemo<Scene>(
    () => ({ layout, top: TOP, paths, story, surroundings }),
    [layout, paths, story, surroundings],
  );

  const { root, world, canvas, snapshot, showAll } = useStageEngine({
    ref: props.ref,
    scene,
    step: props.step,
    playing: props.playing,
    quiet: highlighted.length > 0,
    roomBelow: props.roomBelow,
    onStep: props.onStep,
    onEnd: props.onEnd,
  });
  useCanvasClicks(root, {
    onClickAway: props.onClickAway,
    onDoubleClick(partId) {
      const part = findPart(board, partId);
      if (part && canOpen(part)) onOpen(partId);
    },
  });

  const beat = story?.[snapshot.beat];
  const focus = useMemo(() => {
    if (highlighted.length)
      return new Set([...highlighted, ...(selected ? neighboursOf(board, selected) : [])]);
    return beat?.focus ?? null;
  }, [highlighted, selected, beat, board]);
  const activeWires = useMemo(() => {
    const ids = highlighted.length ? [] : (beat?.moves.map((m) => m.wire) ?? []);
    const linked = board.wires.filter((w) => selected && (w.from === selected || w.to === selected));
    return new Set([...ids, ...linked.map((w) => w.id)]);
  }, [highlighted, selected, beat, board]);
  /** How full a part is by now. Not while the canvas is about something else. */
  const levelOf = (part: string) => {
    const i = highlighted.length || !beat ? -1 : beat.levels.findIndex((level) => level.part === part);
    return i < 0 ? undefined : { ...beat!.levels[i], full: snapshot.levels[i] ?? 0 };
  };
  const status = highlighted.length || !beat ? [] : snapshot.lines.flatMap((i) => beat.lines[i] ?? []);

  return (
    <div
      ref={root}
      className="relative size-full cursor-grab touch-none overflow-hidden active:cursor-grabbing"
    >
      <div
        ref={world}
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: layout.w, height: layout.h }}
      >
        {surroundings
          .map((surrounding, i) => (
            <SurroundingBoard
              key={i}
              surrounding={surrounding}
              paths={surrounding.paths}
              // A table map says whose tables it shows.
              title={i === 0 && board.map ? board.name : undefined}
              onLeave={(part) => onLeave(i + 1, part)}
            />
          ))
          .reverse()}
        {board.groups.map((g) => (
          <GroupZone
            key={g.id}
            label={g.label}
            box={layout.groups[g.id]}
            selected={g.id === props.group}
            // Tables are sorted into groups by their names alone, so there is nothing to explain.
            onSelect={board.map ? undefined : () => props.onSelectGroup(g.id)}
          />
        ))}
        <WireLayer paths={paths} active={activeWires} faded={focus !== null} />
        {board.parts.map((part) =>
          part.lines ? (
            <TableCard
              key={part.id}
              part={part}
              style={boxStyle(layout.parts[part.id])}
              selected={part.id === selected}
              faded={focus !== null && !focus.has(part.id)}
              onSelect={() => onSelect(part.id)}
            />
          ) : (
            <PartCard
              key={part.id}
              part={part}
              opens={canOpen(part)}
              style={boxStyle(layout.parts[part.id])}
              selected={part.id === selected}
              active={snapshot.active.includes(part.id)}
              faded={focus !== null && !focus.has(part.id)}
              drawnInside={drawnInside.includes(part.id)}
              drawingInside={drawingInside.includes(part.id)}
              changed={props.changed.includes(part.id)}
              difference={props.differences.find((one) => one.part === part.id)}
              level={levelOf(part.id)}
              status={status.filter((line) => line.part === part.id)}
              onSelect={() => onSelect(part.id)}
              onOpen={() => onOpen(part.id)}
              onStop={() => props.onStop(part.id)}
            />
          ),
        )}
      </div>
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
      {snapshot.lost && (
        <Button
          variant="outline"
          size="sm"
          className="absolute left-1/2 -translate-x-1/2 bg-card dark:bg-card"
          style={{ bottom: props.roomBelow + 16 }}
          onClick={showAll}
        >
          Back to board
        </Button>
      )}
    </div>
  );
}

const toPaths = (wires: Record<string, Point[]>) =>
  Object.fromEntries(Object.entries(wires).map(([id, corners]) => [id, wirePath(corners)]));
