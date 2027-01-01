import { IconButton } from "@/components/IconButton";
import { RightPanelIcon } from "@/components/PanelIcon";
import { cn } from "cn";
import { MoreHorizontal, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Board } from "@shared/board";
import { ALL_TABLES, insideId, isInside, isShared } from "@shared/board-id";
import type { Difference } from "@shared/explanation";
import type { OuterBoard } from "@shared/protocol";
import { ActionMenu } from "@/components/ActionMenu";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useShortcuts } from "@/lib/useShortcuts";
import type { OnScreen } from "../chat/chat-store";
import { useDrawAhead } from "../drawing/useDrawAhead";
import { useDrawings } from "../drawing/useDrawings";
import { FindDialog } from "../find/FindDialog";
import type { FoundPart } from "../find/find-parts";
import { Hint } from "../hints/Hint";
import { useHints } from "../hints/useHints";
import { placeInside } from "../navigation/history";
import type { Crumb } from "../navigation/path";
import { useSettings } from "../settings/useSettings";
import { TitleBar } from "../navigation/TitleBar";
import { NewsButton } from "../news/NewsButton";
import { ChangedPartDialog } from "../news/ChangedPartDialog";
import { filesOf } from "../news/files-of";
import { useComparison } from "../news/useComparison";
import type { ProjectNews } from "../news/useNews";
import { ShareDialog } from "../share/ShareDialog";
import type { Navigation } from "../navigation/useNavigation";
import { BoardCanvas, type CanvasHandle } from "./canvas/BoardCanvas";
import { findPart, opens } from "./model";
import { SidePanel, type PanelState } from "./SidePanel";
import { FlowPlayer, PLAYER_ROOM } from "./story/FlowPlayer";
import { useBoardControls } from "./useBoardControls";
import { partTowards, type Direction } from "./walk";

type Props = {
  id: string;
  board: Board;
  outer: OuterBoard[];
  /** The way to this board. */
  path: Crumb[];
  drawnInside: string[];
  drawingInside: string[];
  navigation: Navigation;
  onScreen(now: OnScreen | null): void;
  panel: PanelState;
  news: ProjectNews;
  resume?: string;
  /** What the chat covers at the bottom of the board. */
  roomBelow: number;
  /** Whether the chat covers all of the board. */
  covered: boolean;
};

const NO_DIFFERENCES: Difference[] = [];

/** A board with everything around it: its flows and what is on screen explained on the right. */
export function BoardView(props: Props) {
  const {
    id,
    board,
    outer,
    path,
    drawnInside,
    drawingInside,
    navigation,
    onScreen,
    panel,
    news,
    roomBelow,
    covered,
  } = props;
  const [arrival] = useState(props.resume ?? navigation.place.target);
  const [finding, setFinding] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [confirmingRedraw, setConfirmingRedraw] = useState(false);
  const canvas = useRef<CanvasHandle>(null);
  const drawings = useDrawings();
  const settings = useSettings();
  useDrawAhead(id);
  const controls = useBoardControls(board, canvas, arrival);
  const { state, selected, group, told } = controls;
  const { highlight, showFlow, compare, showBoard } = controls;
  const comparison = useComparison(
    id,
    state.change,
    controls.compare,
    controls.comparePair,
    state.compared && { playing: state.playing, toggle: controls.togglePlay },
  );
  // One change at a time while it is open, and otherwise all that is new.
  const touched = [
    ...(state.change
      ? [...news.fresh, ...news.earlier].filter(({ sha }) => sha === state.change)
      : news.fresh
    ).flatMap((change) => change.parts),
    ...comparison.differences.map(({ part }) => part),
  ];
  useEffect(() => {
    onScreen({ id, board, part: selected, group, highlight, compare, showFlow, showBoard });
    return () => onScreen(null);
  }, [id, board, selected, group, highlight, compare, showFlow, showBoard, onScreen]);

  const { hint, used } = useHints({
    telling: !!told,
    selected: !!selected,
    hasInside: !!selected && drawnInside.includes(selected.id),
  });

  function open(partId: string) {
    used("inside");
    const part = findPart(board, partId);
    if (part) void drawings.open(placeInside(navigation.place, part));
  }
  const stop = (partId: string) => void drawings.stop(insideId(id, partId));
  function leave(levels: number, target?: string) {
    navigation.goToLevel(navigation.place.names.length - levels, target);
  }
  /** Goes to every table of a database, from its map or from the board it is on. */
  function openAllTables(databaseId?: string) {
    const part = databaseId ? findPart(board, databaseId) : null;
    const map = part ? placeInside(navigation.place, part) : navigation.place;
    void drawings.open(placeInside(map, { id: ALL_TABLES, name: "All tables" }));
  }
  /** Goes to a table on the map inside a part. */
  function openTable(partId: string, table: string) {
    const part = findPart(board, partId);
    if (part) void drawings.open({ ...placeInside(navigation.place, part), target: table });
  }
  function stepOut() {
    const typingIn = document.activeElement;
    if (typingIn instanceof HTMLTextAreaElement) typingIn.blur();
    else if (controls.focused) controls.goBack();
    else leave(1);
  }

  /** Lets go of what is open, and after that leaves the part this is the inside of. */
  function clickAway(isOutside: boolean) {
    if (controls.focused) controls.goBack();
    else if (isOutside) leave(1);
  }

  /** Selects what was clicked, or lets go of it, with the panel there to explain it. */
  function explain(isSelected: boolean, toggle: () => void) {
    panel.onTab("details");
    panel.onHide(false);
    // With the panel hidden, clicking it again asks to read about it, not to let go of it.
    if (!(panel.hidden && isSelected)) toggle();
  }

  /** Goes to the next part with the keyboard. */
  function walk(direction: Direction) {
    used("walk");
    const next = partTowards(board, state.selected, direction);
    if (!next) return;
    panel.onTab("details");
    controls.select(next);
  }
  function find() {
    used("find");
    setFinding(true);
  }
  function goToStep(step: number) {
    used("steps");
    controls.goToStep(step);
  }

  /** Opens a part that was found, here or on the board it is on. */
  function goToFound({ id: on, names, part }: FoundPart) {
    setFinding(false);
    panel.onTab("details");
    panel.onHide(false);
    if (on === id) controls.select(part.id);
    else void drawings.open({ id: on, names, target: part.id });
  }
  function lookInsideFound({ part, ...place }: FoundPart) {
    setFinding(false);
    void drawings.open(placeInside(place, part));
  }

  /** Goes to the whole project, where what is new is listed. */
  function showNews() {
    panel.onTab("changes");
    panel.onHide(false);
    news.markTold();
    if (outside.length) navigation.goToLevel(1);
    else controls.showBoard();
  }

  const readPart = findPart(board, comparison.reading);
  const readDifference = comparison.differences.find(({ part }) => part === comparison.reading);
  const outside = path.slice(0, -1);
  const here = path[path.length - 1];
  const { step } = state;
  useShortcuts({
    escape: stepOut,
    "cmd+f": find,
    "cmd+enter": selected && opens(id, selected, drawnInside) ? () => open(selected.id) : undefined,
    "alt+arrowleft": () => walk("left"),
    "alt+arrowright": () => walk("right"),
    "alt+arrowup": () => walk("up"),
    "alt+arrowdown": () => walk("down"),
    space: board.flows.length ? controls.togglePlay : undefined,
    arrowleft: told && step > 0 ? () => goToStep(step - 1) : undefined,
    arrowright: told && step < told.steps.length - 1 ? () => goToStep(step + 1) : undefined,
  });

  return (
    <div className="flex h-full">
      <main className="relative min-w-0 flex-1">
        <div
          className={cn(
            "size-full animate-in fade-in duration-300",
            navigation.direction === "out" && "zoom-in-110",
          )}
        >
          <BoardCanvas
            ref={canvas}
            board={board}
            outer={outer}
            told={told}
            step={step}
            playing={state.playing}
            roomBelow={roomBelow + (told ? PLAYER_ROOM : 0)}
            selected={state.selected}
            group={state.group}
            highlighted={state.highlighted}
            drawnInside={drawnInside}
            drawingInside={drawingInside}
            changed={touched}
            // While it plays, the cards have room for what happens in them.
            differences={state.compared ? NO_DIFFERENCES : comparison.differences}
            canOpen={(part) => opens(id, part, drawnInside)}
            onSelect={(part) => {
              if (state.change && touched.includes(part)) return comparison.read(part);
              explain(part === state.selected, () => controls.togglePart(part));
            }}
            onSelectGroup={(clicked) => {
              explain(clicked === state.group, () => controls.toggleGroup(clicked));
            }}
            onClickAway={clickAway}
            onOpen={open}
            onStop={stop}
            onLeave={leave}
            onStep={controls.onStep}
            onEnd={controls.onEnd}
          />
        </div>
        <TitleBar
          navigation={navigation}
          empty={covered}
          crumbs={[...outside, { ...here, onSelect: controls.showBoard }, ...controls.path]}
        >
          <NewsButton news={news} onShow={showNews} />
          <IconButton icon={Search} label="Find a part" shortcut="⌘F" onClick={find} />
          <ActionMenu
            icon={MoreHorizontal}
            label="More"
            actions={[
              { label: "Fit to window", onSelect: () => canvas.current?.showAll() },
              // A table map is read from the code each time, so it is neither drawn nor shared.
              ...(board.map ? [] : [{ label: "Share as picture", onSelect: () => setSharing(true) }]),
              ...(board.map || isShared(id)
                ? []
                : [{ label: "Redraw", onSelect: () => setConfirmingRedraw(true) }]),
              { label: "Settings", onSelect: settings.open },
            ]}
          />
          <IconButton
            icon={RightPanelIcon}
            label={panel.hidden ? "Show panel" : "Hide panel"}
            onClick={() => panel.onHide(!panel.hidden)}
          />
        </TitleBar>
        {hint && !covered && <Hint id={hint} />}
        {told && (
          <FlowPlayer
            roomBelow={roomBelow}
            flow={told}
            version={state.compared?.version}
            onVersion={controls.showVersion}
            step={step}
            playing={state.playing}
            onTogglePlay={controls.togglePlay}
            onStep={controls.goToStep}
            onClose={controls.stopTelling}
          />
        )}
      </main>
      {!panel.hidden && (
        <SidePanel
          boardId={id}
          board={board}
          outer={outer}
          drawnInside={drawnInside}
          drawingInside={drawingInside}
          controls={controls}
          panel={panel}
          news={news}
          comparison={comparison}
          onOpen={open}
          onStop={stop}
          onOpenTable={openTable}
          onOpenAllTables={openAllTables}
        />
      )}
      {finding && (
        <FindDialog
          here={{ id, names: navigation.place.names, parts: board.parts }}
          onPick={goToFound}
          onLookInside={lookInsideFound}
          onClose={() => setFinding(false)}
        />
      )}
      {sharing && <ShareDialog id={id} board={board} onClose={() => setSharing(false)} />}
      {readPart && (
        <ChangedPartDialog
          board={id}
          part={readPart}
          difference={readDifference}
          files={filesOf(readPart, comparison.files, readDifference?.proof.file)}
          onClose={() => comparison.read(null)}
        />
      )}
      <ConfirmDialog
        open={confirmingRedraw}
        title="Redraw this board?"
        description={
          isInside(id)
            ? "Claude reads this part again and replaces the drawing. It takes a few minutes."
            : "Claude reads the latest code and draws it again, which takes a few minutes. The boards inside its parts are replaced too."
        }
        action="Redraw"
        onOpenChange={setConfirmingRedraw}
        onConfirm={() => void drawings.redraw({ id, names: navigation.place.names })}
      />
    </div>
  );
}
