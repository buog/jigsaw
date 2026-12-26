import { cn } from "cn";
import { MoreHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import type { Board } from "@shared/board";
import { isInside } from "@shared/board-id";
import type { OuterBoard } from "@shared/protocol";
import { ActionMenu } from "@/components/ActionMenu";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useShortcuts } from "@/lib/useShortcuts";
import { useChat } from "../chat/useChat";
import { useDrawings } from "../drawing/useDrawings";
import { placeInside, type Target } from "../navigation/history";
import { Sidebar, SIDEBAR_WIDTH } from "../navigation/Sidebar";
import { TitleBar } from "../navigation/TitleBar";
import type { Navigation } from "../navigation/useNavigation";
import { BoardCanvas, type CanvasHandle } from "./canvas/BoardCanvas";
import { canLookInside, findPart } from "./model";
import { SidePanel } from "./SidePanel";
import { FlowList, type FlowSet } from "./story/FlowList";
import { FlowPlayer, PLAYER_ROOM } from "./story/FlowPlayer";
import { useBoardControls } from "./useBoardControls";

type Props = {
  id: string;
  board: Board;
  outer: OuterBoard[];
  drawnInside: string[];
  drawingInside: string[];
  navigation: Navigation;
};

/** A board with everything around it: flows on the left, and details or chat on the right. */
export function BoardView({ id, board, outer, drawnInside, drawingInside, navigation }: Props) {
  const [arrival] = useState(navigation.place.target);
  const [confirmingRedraw, setConfirmingRedraw] = useState(false);
  const canvas = useRef<CanvasHandle>(null);
  const chatInput = useRef<HTMLTextAreaElement>(null);
  const drawings = useDrawings();
  const controls = useBoardControls(board, canvas, arrival);
  const { state, selected, group, flows, told } = controls;
  const chat = useChat(id, controls.highlight);

  function open(partId: string) {
    const part = findPart(board, partId);
    if (part) void drawings.open(placeInside(navigation.place, part));
  }
  function leave(levels: number, target?: Target) {
    navigation.goToLevel(navigation.place.names.length - levels, target);
  }
  function ask(question: string) {
    void chat.ask(question, selected ?? group);
    controls.showChat();
  }
  function stepOut() {
    if (document.activeElement === chatInput.current) chatInput.current?.blur();
    else if (controls.canGoBack) controls.goBack();
    else leave(1);
  }

  const { step } = state;
  useShortcuts({
    "cmd+k": () => chatInput.current?.focus(),
    escape: stepOut,
    space: board.flows.length ? controls.togglePlay : undefined,
    arrowleft: told && step > 0 ? () => controls.goToStep(step - 1) : undefined,
    arrowright: told && step < told.steps.length - 1 ? () => controls.goToStep(step + 1) : undefined,
  });

  const flowSets: FlowSet[] = [
    ...(group ? [{ group: group.id, title: group.label, flows }] : []),
    { group: null, title: group ? "All flows" : "Flows", flows: board.flows },
  ];

  return (
    <div className="flex h-full">
      <Sidebar boardId={id} project={navigation.place.names[0]!}>
        <FlowList
          sets={flowSets}
          telling={state.telling ? state : null}
          onStart={controls.startFlow}
          onTogglePlay={controls.togglePlay}
        />
      </Sidebar>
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
            group={state.group}
            told={told}
            step={step}
            playing={state.playing}
            roomBelow={told ? PLAYER_ROOM : 0}
            selected={state.selected}
            highlighted={state.highlighted}
            drawnInside={drawnInside}
            drawingInside={drawingInside}
            canOpen={(part) => canLookInside(id, part)}
            onSelect={controls.togglePart}
            onSelectGroup={controls.toggleGroup}
            onClickAway={() => controls.canGoBack && controls.goBack()}
            onOpen={open}
            onLeave={leave}
            onStep={controls.onStep}
            onEnd={controls.onEnd}
          />
        </div>
        <TitleBar navigation={navigation} besideSidebar>
          <ActionMenu
            icon={MoreHorizontal}
            label="More"
            actions={[
              { label: "Fit to window", onSelect: () => canvas.current?.showAll() },
              { label: "Redraw", onSelect: () => setConfirmingRedraw(true) },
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
            onStop={controls.stopTelling}
          />
        )}
      </main>
      <SidePanel
        boardId={id}
        board={board}
        part={selected}
        group={group}
        roomTaken={SIDEBAR_WIDTH}
        chat={chat}
        inputRef={chatInput}
        onAsk={ask}
        onSelect={controls.select}
        onOpen={open}
        onBack={controls.goBack}
        onResized={controls.lookAtSelected}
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
