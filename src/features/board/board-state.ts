/** What a person is looking at on a board. */
export type BoardState = {
  /** The part whose own flows are told. It stays selected while they are. */
  within: string | null;
  /** The flow being told, or the last one that was. */
  flow: number;
  /** Whether it is being told, playing or paused. Otherwise the board is at rest. */
  telling: boolean;
  step: number;
  playing: boolean;
  selected: string | null;
  /** Parts that stay bright while the rest fade. */
  highlighted: string[];
  /** Whether the chat is shown in place of the whole board's details. An open part goes in front. */
  chatting: boolean;
};
export type BoardAction =
  | { type: "select"; part: string }
  | { type: "highlight"; parts: string[] }
  | { type: "clearSelection" }
  /** Lets go of the part in front of the chat. What an answer points at stays bright. */
  | { type: "showChat" }
  | { type: "closeChat" }
  /** Leaves everything, back to the whole board at rest. */
  | { type: "showBoard" }
  | { type: "chooseFlow"; flow: number }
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
  telling: false,
  step: 0,
  playing: false,
  selected: null,
  highlighted: [],
  chatting: false,
};
/** Opens a board with a part already open, as when it was clicked from inside its neighbour. */
export const initialState = (part?: string): BoardState =>
  part ? boardReducer(INITIAL_STATE, { type: "select", part }) : INITIAL_STATE;

const NOTHING_SELECTED = { selected: null, highlighted: [] };
/** Leaving a part forgets which of its flows was told, because the board counts its own. */
const atRest = (state: BoardState): BoardState => ({
  ...state,
  within: null,
  flow: state.within ? 0 : state.flow,
  telling: false,
  playing: false,
  step: 0,
});
/** Ends the flows of a part. */
const leavePart = (state: BoardState) => (state.within ? atRest(state) : state);
/** What moving through a flow lets go of. The part it belongs to stays selected. */
const deselect = (state: BoardState) => (state.within ? { highlighted: [] } : NOTHING_SELECTED);

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case "select":
      return {
        ...(action.part === state.within ? state : leavePart(state)),
        selected: action.part,
        highlighted: [action.part],
        playing: false,
      };
    case "highlight":
      return { ...leavePart(state), highlighted: action.parts, playing: false };
    case "clearSelection":
      return { ...leavePart(state), ...NOTHING_SELECTED };
    case "showChat":
      return { ...leavePart(state), selected: null, chatting: true };
    case "closeChat":
      return { ...leavePart(state), ...NOTHING_SELECTED, chatting: false };
    case "chooseFlow":
      return {
        ...state,
        ...NOTHING_SELECTED,
        within: null,
        flow: action.flow,
        telling: true,
        playing: true,
        step: 0,
      };
    case "showBoard":
      return { ...atRest(state), ...NOTHING_SELECTED, chatting: false };
    case "choosePartFlow":
      return {
        ...state,
        selected: action.part,
        highlighted: [],
        within: action.part,
        flow: action.flow,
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
      return state.within
        ? boardReducer(leavePart(state), { type: "select", part: state.within })
        : atRest(state);
  }
}
