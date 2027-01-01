import { useCallback, useEffect, useMemo, useReducer, type RefObject } from "react";
import type { Board, Flow } from "@shared/board";
import type { FlowPair, Version } from "@shared/explanation";
import type { Crumb } from "../navigation/path";
import { boardReducer, initialState } from "./board-state";
import type { CanvasHandle } from "./canvas/BoardCanvas";
import { findGroup, findPart, partsAround, partsIn } from "./model";
import { firstDifferent, fitsBoard, flowsThrough } from "./story/steps";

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
  const group = findGroup(board, state.group);
  const partFlows = useMemo(
    () => (state.selected ? flowsThrough(board, [state.selected]) : []),
    [board, state.selected],
  );
  /** The flows to choose from now. */
  const flows = state.within ? partFlows : board.flows;
  /** Missing at rest. */
  const { compared } = state;
  const told = state.telling ? (compared?.[compared.version] ?? state.shown ?? flows[state.flow]) : undefined;
  const showAll = useCallback(() => canvas.current?.showAll(), [canvas]);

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
  const compare = useCallback(
    (change: string, parts: string[]) => {
      dispatch({ type: "compare", change, parts });
      canvas.current?.lookAt(parts);
    },
    [canvas],
  );
  /** Plays what an open change made different, as it was. */
  const comparePair = useCallback(
    (change: string, pair: FlowPair) => {
      dispatch({ type: "comparePair", change, pair });
      canvas.current?.goTo(firstDifferent(pair, "before"));
      showAll();
    },
    [canvas, showAll],
  );
  function showVersion(version: Version) {
    if (!compared) return;
    dispatch({ type: "showVersion", version });
    canvas.current?.goTo(firstDifferent(compared, version));
    showAll();
  }
  /** Plays a flow that came with an answer. False if the board has changed too much for it. */
  const showFlow = useCallback(
    (flow: Flow) => {
      if (!fitsBoard(board, flow)) return false;
      const index = board.flows.findIndex(({ id, title }) => id === flow.id && title === flow.title);
      dispatch(index < 0 ? { type: "showFlow", flow } : { type: "chooseFlow", flow: index });
      canvas.current?.goTo(0);
      canvas.current?.showAll();
      return true;
    },
    [board, canvas],
  );
  function lookAtSelected() {
    if (selected) canvas.current?.lookAt(partsAround(board, selected.id));
  }
  function select(part: string) {
    dispatch({ type: "select", part });
    canvas.current?.lookAt(partsAround(board, part));
  }
  const showBoard = useCallback(() => {
    dispatch({ type: "showBoard" });
    showAll();
  }, [showAll]);
  /** Whether anything on the canvas stands out from the rest. */
  const focused = !!state.selected || state.highlighted.length > 0 || !!state.change || state.telling;
  /** One step back towards the whole board: from the part, what an answer pointed at, or the flow. */
  function goBack() {
    if (compared) return stopTelling();
    if (state.selected || state.highlighted.length || state.change) {
      dispatch({ type: "clearSelection" });
      canvas.current?.letGo();
    } else {
      dispatch({ type: "stopTelling" });
      showAll();
    }
  }
  /** Ends the flow. If it showed a change, that change is on the board again. */
  function stopTelling() {
    dispatch({ type: "stopTelling" });
    if (compared?.parts.length) canvas.current?.lookAt(compared.parts);
  }
  /** Selecting a part again lets go of it. */
  function togglePart(part: string) {
    if (part === state.selected) goBack();
    else select(part);
  }
  /** Clicking the name of a group again lets go of it. */
  function toggleGroup(id: string) {
    if (id === state.group) return goBack();
    const parts = partsIn(board, id).map((part) => part.id);
    dispatch({ type: "selectGroup", group: id, parts });
    canvas.current?.lookAt(parts);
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

  /** From the board to the part that is open on it. */
  const path: Crumb[] = selected ? [{ label: selected.name, onSelect: () => select(selected.id) }] : [];

  return {
    state,
    path,
    selected,
    group,
    partFlows,
    /** The flows of the whole board. */
    flows: board.flows,
    told,
    focused,
    highlight,
    compare,
    comparePair,
    showVersion,
    showFlow,
    lookAtSelected,
    select,
    goBack,
    togglePart,
    toggleGroup,
    startFlow,
    startPartFlow,
    togglePlay,
    goToStep,
    stopTelling,
    showBoard,
    onStep: (step: number) => dispatch({ type: "stepped", step }),
    onEnd: () => dispatch({ type: "ended" }),
  };
}
export type BoardControls = ReturnType<typeof useBoardControls>;
