import { useCallback, useEffect, useMemo, useReducer, type RefObject } from "react";
import type { Board } from "@shared/board";
import type { Target } from "../navigation/history";
import { boardReducer, initialState } from "./board-state";
import type { CanvasHandle } from "./canvas/BoardCanvas";
import { findPart, partsAround } from "./model";
import { flowsThrough } from "./story/steps";

/** What a person is looking at on a board, and everything they can do there. Each move also points the camera. */
export function useBoardControls(
  board: Board,
  canvas: RefObject<CanvasHandle | null>,
  /** What to show at first. Without it, the whole board. */
  arrival?: Target,
) {
  const [state, dispatch] = useReducer(boardReducer, null, () =>
    initialState(arrival?.type === "part" && findPart(board, arrival.id) ? arrival.id : null),
  );
  const selected = findPart(board, state.selected);
  const group = board.groups.find((g) => g.id === state.group) ?? null;
  const flows = useMemo(
    () => (state.group ? flowsThrough(board, state.group) : board.flows),
    [board, state.group],
  );
  /** Missing at rest, and in a group that no flow passes through. */
  const told = state.telling ? flows[state.flow] : undefined;
  const showAll = () => canvas.current?.showAll();

  useEffect(() => {
    if (!arrival) return;
    const frame = requestAnimationFrame(() => canvas.current?.lookAt(partsAround(board, arrival)));
    return () => cancelAnimationFrame(frame);
  }, [arrival, board, canvas]);

  const highlight = useCallback(
    (parts: string[]) => {
      dispatch({ type: "highlight", parts });
      canvas.current?.lookAt(parts);
    },
    [canvas],
  );
  function lookAtSelected() {
    if (selected) canvas.current?.lookAt(partsAround(board, { type: "part", id: selected.id }));
  }
  function select(part: string) {
    dispatch({ type: "select", part });
    canvas.current?.lookAt(partsAround(board, { type: "part", id: part }));
  }
  function closeChat() {
    dispatch({ type: "closeChat" });
    showAll();
  }
  /** Whether anything on the canvas stands out from the rest. */
  const focused = state.highlighted.length > 0 || state.telling;
  /** One step back towards the whole board: from the part, what an answer pointed at, the group or flow, the chat. */
  function goBack() {
    if (!focused) return closeChat();
    dispatch({ type: state.highlighted.length ? "clearSelection" : "stopTelling" });
    showAll();
  }
  /** Selecting a part again lets go of it. */
  function togglePart(part: string) {
    if (part === state.selected) goBack();
    else select(part);
  }
  function toggleGroup(id: string) {
    // With a part of the open group in focus, this goes back to the group instead of closing it.
    if (state.highlighted.length && id === state.group) return goBack();
    dispatch({ type: "toggleGroup", group: id });
    showAll();
  }
  function startFlow(inGroup: string | null, flow: number) {
    dispatch({ type: "chooseFlow", flow, group: inGroup });
    canvas.current?.goTo(0);
    showAll();
  }
  function togglePlay() {
    dispatch({ type: "togglePlay" });
    showAll();
  }
  function goToStep(step: number) {
    canvas.current?.goTo(step);
    dispatch({ type: "goTo", step });
    showAll();
  }

  return {
    state,
    selected,
    group,
    flows,
    told,
    /** Whether there is anything to go back from. */
    canGoBack: focused || state.chatting,
    focused,
    highlight,
    lookAtSelected,
    select,
    goBack,
    togglePart,
    toggleGroup,
    startFlow,
    togglePlay,
    goToStep,
    stopTelling: () => dispatch({ type: "stopTelling" }),
    closeChat,
    showChat: () => dispatch({ type: "showChat" }),
    onStep: (step: number) => dispatch({ type: "stepped", step }),
    onEnd: () => dispatch({ type: "ended" }),
  };
}
export type BoardControls = ReturnType<typeof useBoardControls>;
