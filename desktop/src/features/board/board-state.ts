import type { Flow } from "@shared/board";
import type { FlowPair, Version } from "@shared/explanation";
import { firstDifferent } from "./story/steps";

/** What a person is looking at on a board. */
export type BoardState = {
  /** The part whose own flows are told. It stays selected while they are. */
  within: string | null;
  /** The flow being told, or the last one that was. */
  flow: number;
  /** A flow from the chat, told in place of one of the board. */
  shown: Flow | null;
  /** Set while the same thing is told as it was before the open change and as it is since. */
  compared:
    (FlowPair & { version: Version; /** What stands out again afterwards. */ parts: string[] }) | null;
  /** Whether it is being told, playing or paused. Otherwise the board is at rest. */
  telling: boolean;
  step: number;
  playing: boolean;
  selected: string | null;
  /** The group whose name was clicked. Its parts are highlighted. */
  group: string | null;
  /** Parts that stay bright while the rest fade. */
  highlighted: string[];
  /** The change whose before and after is shown. */
  change: string | null;
};
export type BoardAction =
  | { type: "select"; part: string }
  | { type: "selectGroup"; group: string; parts: string[] }
  | { type: "highlight"; parts: string[] }
  /** Shows what a change did to these parts. */
  | { type: "compare"; change: string; parts: string[] }
  | { type: "clearSelection" }
  /** Leaves everything, back to the whole board at rest. */
  | { type: "showBoard" }
  | { type: "chooseFlow"; flow: number }
  /** Tells a flow that came with an answer. */
  | { type: "showFlow"; flow: Flow }
  /** Tells what the open change made different, first as it was. Does nothing if another is open by now. */
  | { type: "comparePair"; change: string; pair: FlowPair }
  | { type: "showVersion"; version: Version }
  | { type: "choosePartFlow"; flow: number; part: string }
  /** Moves within the flow. It keeps playing, or stays paused. */
  | { type: "goTo"; step: number }
  | { type: "togglePlay" }
  | { type: "stepped"; step: number }
  | { type: "ended" }
  | { type: "stopTelling" };

export const INITIAL_STATE: BoardState = {
  within: null,
  flow: 0,
  shown: null,
  compared: null,
  telling: false,
  step: 0,
  playing: false,
  selected: null,
  group: null,
  highlighted: [],
  change: null,
};
/** Opens a board with a part already open, as when it was clicked from inside its neighbour. */
export const initialState = (part?: string): BoardState =>
  part ? boardReducer(INITIAL_STATE, { type: "select", part }) : INITIAL_STATE;

const NOTHING_SELECTED = { selected: null, group: null, highlighted: [], change: null };
/** Leaving a part forgets which of its flows was told, because the board counts its own. */
const atRest = (state: BoardState): BoardState => ({
  ...state,
  within: null,
  flow: state.within ? 0 : state.flow,
  shown: null,
  compared: null,
  telling: false,
  playing: false,
  step: 0,
});
/** Ends the flows of a part or a change. */
const leavePart = (state: BoardState) => (state.within || state.compared ? atRest(state) : state);
/** What moving through a flow lets go of. The part or change it belongs to stays open. */
const deselect = (state: BoardState) =>
  state.compared ? { highlighted: [] } : state.within ? { highlighted: [], change: null } : NOTHING_SELECTED;

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case "select":
      return {
        ...(action.part === state.within ? state : leavePart(state)),
        selected: action.part,
        group: null,
        highlighted: [action.part],
        change: null,
        playing: false,
      };
    case "selectGroup":
      return {
        ...leavePart(state),
        ...NOTHING_SELECTED,
        group: action.group,
        highlighted: action.parts,
        playing: false,
      };
    case "highlight":
      // What was open stays open, since the chat is about it.
      return { ...leavePart(state), highlighted: action.parts, change: null, playing: false };
    case "compare":
      return {
        ...atRest(state),
        ...NOTHING_SELECTED,
        highlighted: action.parts,
        change: action.change,
      };
    case "clearSelection":
      return { ...leavePart(state), ...NOTHING_SELECTED };
    case "chooseFlow":
      return {
        ...state,
        ...NOTHING_SELECTED,
        within: null,
        flow: action.flow,
        shown: null,
        compared: null,
        telling: true,
        playing: true,
        step: 0,
      };
    case "comparePair":
      if (state.change !== action.change) return state;
      return {
        ...atRest(state),
        ...NOTHING_SELECTED,
        change: action.change,
        compared: {
          ...action.pair,
          version: "before",
          parts: state.compared?.parts ?? state.highlighted,
        },
        telling: true,
        playing: true,
        step: firstDifferent(action.pair, "before"),
      };
    case "showVersion":
      if (!state.compared) return state;
      return {
        ...state,
        ...deselect(state),
        compared: { ...state.compared, version: action.version },
        telling: true,
        playing: true,
        step: firstDifferent(state.compared, action.version),
      };
    case "showFlow":
      return { ...atRest(state), ...NOTHING_SELECTED, shown: action.flow, telling: true, playing: true };
    case "showBoard":
      return { ...atRest(state), ...NOTHING_SELECTED };
    case "choosePartFlow":
      return {
        ...state,
        selected: action.part,
        group: null,
        highlighted: [],
        change: null,
        within: action.part,
        flow: action.flow,
        shown: null,
        compared: null,
        telling: true,
        playing: true,
        step: 0,
      };
    case "goTo":
      return { ...state, ...deselect(state), telling: true, step: action.step };
    case "togglePlay":
      return { ...state, ...deselect(state), telling: true, playing: !state.playing };
    case "stepped":
      return state.step === action.step ? state : { ...state, step: action.step };
    case "ended":
      return { ...state, playing: false };
    case "stopTelling":
      if (state.compared) return { ...atRest(state), highlighted: state.compared.parts };
      return state.within
        ? boardReducer(leavePart(state), { type: "select", part: state.within })
        : atRest(state);
  }
}
