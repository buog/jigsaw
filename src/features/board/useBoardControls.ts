import { useCallback, useEffect, useMemo, useReducer, type RefObject } from "react";
import type { Board } from "@shared/board";
import type { Crumb } from "../navigation/path";
import { boardReducer, initialState } from "./board-state";
import type { CanvasHandle } from "./canvas/BoardCanvas";
import { findPart, partsAround } from "./model";
import { flowsThrough } from "./story/steps";

/** What a person is looking at on a board, and everything they can do there. Each move also points the camera. */
export function useBoardControls(
  board: Board,
  canvas: RefObject<CanvasHandle | null>,
  /** The part to open at first. Without it, the whole board. */
  arrival?: string,
) {
  const [state, dispatch] = useReducer(boardReducer, null, () =>
    initialState(arrival && findPart(board, arrival) ? arrival : undefined),
  );
  const selected = findPart(board, state.selected);
  const partFlows = useMemo(
    () => (state.selected ? flowsThrough(board, [state.selected]) : []),
    [board, state.selected],
  );
  /** The flows to choose from now. */
  const flows = state.within ? partFlows : board.flows;
  /** Missing at rest. */
  const told = state.telling ? flows[state.flow] : undefined;
  const showAll = () => canvas.current?.showAll();

  useEffect(() => {
    if (!arrival || !findPart(board, arrival)) return;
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
    if (selected) canvas.current?.lookAt(partsAround(board, selected.id));
  }
  function select(part: string) {
    dispatch({ type: "select", part });
    canvas.current?.lookAt(partsAround(board, part));
  }
  function closeChat() {
    dispatch({ type: "closeChat" });
    showAll();
  }
  function showBoard() {
    dispatch({ type: "showBoard" });
    showAll();
  }
  /** Whether anything on the canvas stands out from the rest. */
  const focused = !!state.selected || state.highlighted.length > 0 || state.telling;
  /** One step back towards the whole board: from the part, what an answer pointed at, the flow, the chat. */
  function goBack() {
    if (!focused) return closeChat();
    dispatch({ type: state.selected || state.highlighted.length ? "clearSelection" : "stopTelling" });
    showAll();
  }
  /** Selecting a part again lets go of it. */
  function togglePart(part: string) {
    if (part === state.selected) goBack();
    else select(part);
  }
  function startFlow(flow: number) {
    dispatch({ type: "chooseFlow", flow });
    canvas.current?.goTo(0);
    showAll();
  }
  function startPartFlow(part: string, flow: number) {
    dispatch({ type: "choosePartFlow", flow, part });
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

  /** From the board to what is open on it: a part, or the chat. */
  const path: Crumb[] = [];
  if (selected) path.push({ label: selected.name, onSelect: () => select(selected.id) });
  if (!path.length && state.chatting) path.push({ label: "Chat", onSelect: closeChat });

  return {
    state,
    path,
    selected,
    partFlows,
    told,
    /** Whether there is anything to go back from. */
    canGoBack: focused || state.chatting,
    focused,
    highlight,
    lookAtSelected,
    select,
    goBack,
    togglePart,
    startFlow,
    startPartFlow,
    togglePlay,
    goToStep,
    stopTelling: () => dispatch({ type: "stopTelling" }),
    showBoard,
    showChat: () => dispatch({ type: "showChat" }),
    onStep: (step: number) => dispatch({ type: "stepped", step }),
    onEnd: () => dispatch({ type: "ended" }),
  };
}
export type BoardControls = ReturnType<typeof useBoardControls>;
