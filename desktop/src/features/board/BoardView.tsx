import { cn } from "cn";
import { MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Board } from "@shared/board";
import { ALL_TABLES, insideId, isInside } from "@shared/board-id";
import type { OuterBoard } from "@shared/protocol";
import { ActionMenu } from "@/components/ActionMenu";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useShortcuts } from "@/lib/useShortcuts";
import type { OnScreen } from "../chat/useChats";
import { useDrawAhead } from "../drawing/useDrawAhead";
import { useDrawings } from "../drawing/useDrawings";
import { placeInside } from "../navigation/history";
import type { Crumb } from "../navigation/path";
import { useSettings } from "../settings/useSettings";
import { TitleBar } from "../navigation/TitleBar";
import { NewsButton } from "../news/NewsButton";
import type { ProjectNews } from "../news/useNews";
import type { Navigation } from "../navigation/useNavigation";
import { BoardCanvas, type CanvasHandle } from "./canvas/BoardCanvas";
import { findPart, opens } from "./model";
import { SidePanel, type PanelState } from "./SidePanel";
import { FlowPlayer, PLAYER_ROOM } from "./story/FlowPlayer";
import { useBoardControls } from "./useBoardControls";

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
};

/** A board with everything around it: its flows and what is on screen explained on the right. */
export function BoardView(props: Props) {
  const { id, board, outer, path, drawnInside, drawingInside, navigation, onScreen, panel, news } = props;
  const [arrival] = useState(props.resume ?? navigation.place.target);
  const [confirmingRedraw, setConfirmingRedraw] = useState(false);
  const canvas = useRef<CanvasHandle>(null);
  const drawings = useDrawings();
  const settings = useSettings();
  useDrawAhead(id);
  const controls = useBoardControls(board, canvas, arrival);
  const { state, selected, told } = controls;
  const { highlight } = controls;
  useEffect(() => {
    onScreen({ id, board, part: selected, highlight });
    return () => onScreen(null);
  }, [id, board, selected, highlight, onScreen]);

  function open(partId: string) {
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

  /** Goes to the whole project, where what is new is listed. */
  function showNews() {
    panel.onTab("details");
    news.markTold();
    if (outside.length) navigation.goToLevel(1);
    else controls.showBoard();
  }

  const outside = path.slice(0, -1);
  const here = path[path.length - 1];
  const { step } = state;
  useShortcuts({
    escape: stepOut,
    space: board.flows.length ? controls.togglePlay : undefined,
    arrowleft: told && step > 0 ? () => controls.goToStep(step - 1) : undefined,
    arrowright: told && step < told.steps.length - 1 ? () => controls.goToStep(step + 1) : undefined,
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
            roomBelow={told ? PLAYER_ROOM : 0}
            selected={state.selected}
            highlighted={state.highlighted}
            drawnInside={drawnInside}
            drawingInside={drawingInside}
            changed={outside.length ? [] : news.fresh.flatMap((change) => change.parts)}
            canOpen={(part) => opens(id, part, drawnInside)}
            onSelect={(part) => {
              panel.onTab("details");
              controls.togglePart(part);
            }}
            onClickAway={() => controls.focused && controls.goBack()}
            onOpen={open}
            onStop={stop}
            onLeave={leave}
            onStep={controls.onStep}
            onEnd={controls.onEnd}
          />
        </div>
        <TitleBar
          navigation={navigation}
          crumbs={[...outside, { ...here, onSelect: controls.showBoard }, ...controls.path]}
        >
          <NewsButton news={news} onShow={showNews} />
          <ActionMenu
            icon={MoreHorizontal}
            label="More"
            actions={[
              { label: "Fit to window", onSelect: () => canvas.current?.showAll() },
              // A table map is read from the code each time.
              ...(board.map ? [] : [{ label: "Redraw", onSelect: () => setConfirmingRedraw(true) }]),
              { label: "Settings", onSelect: settings.open },
            ]}
          />
        </TitleBar>
        {told && (
          <FlowPlayer
            flow={told}
            step={step}
            playing={state.playing}
            onTogglePlay={controls.togglePlay}
            onStep={controls.goToStep}
            onClose={controls.stopTelling}
          />
        )}
      </main>
      <SidePanel
        boardId={id}
        board={board}
        outer={outer}
        drawnInside={drawnInside}
        drawingInside={drawingInside}
        controls={controls}
        panel={panel}
        news={news}
        onOpen={open}
        onStop={stop}
        onOpenTable={openTable}
        onOpenAllTables={openAllTables}
      />
      <ConfirmDialog
        open={confirmingRedraw}
        title="Redraw this board?"
        description={
          isInside(id)
            ? "Claude reads this part again and replaces the drawing."
            : "Claude reads the latest code. This board and everything drawn inside it are replaced."
        }
        action="Redraw"
        onOpenChange={setConfirmingRedraw}
        onConfirm={() => void drawings.redraw({ id, names: navigation.place.names })}
      />
    </div>
  );
}
