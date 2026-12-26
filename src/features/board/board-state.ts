/** What a person is looking at on a board. */
export type BoardState = {
  /** The group that is open: its details are shown, and its flows are told instead of the whole board's. */
  group: string | null;
  /** The flow being told, or the last one that was. */
  flow: number;
  /** Whether it is being told, playing or paused. Otherwise the board is at rest. */
  telling: boolean;
  step: number;
  playing: boolean;
  selected: string | null;
  /** Parts that stay bright while the rest fade. */
  highlighted: string[];
  /** Whether the chat is shown in place of the whole board's details. An open part or group goes in front. */
  chatting: boolean;
};
export type BoardAction =
  | { type: "select"; part: string }
  | { type: "highlight"; parts: string[] }
  | { type: "clearSelection" }
  /** Lets go of the part and group in front of the chat. What an answer points at stays bright. */
  | { type: "showChat" }
  | { type: "closeChat" }
  /** Without a group, stays with the one being told. Null means the whole board. */
  | { type: "chooseFlow"; flow: number; group?: string | null }
  /** Moves within the flow. It keeps playing, or stays paused. */
  | { type: "goTo"; step: number }
  | { type: "toggleGroup"; group: string }
  | { type: "togglePlay" }
  | { type: "stepped"; step: number }
  | { type: "ended" }
  | { type: "stopTelling" };

export const INITIAL_STATE: BoardState = {
  group: null,
  flow: 0,
  telling: false,
  step: 0,
  playing: false,
  selected: null,
  highlighted: [],
  chatting: false,
};
/** Opens a board with a part already selected, as when it was clicked from inside its neighbour. */
export const initialState = (selected: string | null): BoardState =>
  selected ? boardReducer(INITIAL_STATE, { type: "select", part: selected }) : INITIAL_STATE;

const NOTHING_SELECTED = { selected: null, highlighted: [] };
/** Leaving a group forgets which of its flows was told, because the board counts its own. */
const atRest = (state: BoardState): BoardState => ({
  ...state,
  group: null,
  flow: state.group ? 0 : state.flow,
  telling: false,
  playing: false,
  step: 0,
});
/** The chat takes the place of an open group. A flow of the whole board carries on beside it. */
const leaveGroup = (state: BoardState) => (state.group ? atRest(state) : state);

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case "select":
      return { ...state, selected: action.part, highlighted: [action.part], playing: false };
    case "highlight":
      return { ...state, highlighted: action.parts, playing: false };
    case "clearSelection":
      return { ...state, ...NOTHING_SELECTED };
    case "showChat":
      return { ...leaveGroup(state), selected: null, chatting: true };
    case "closeChat":
      return { ...state, ...NOTHING_SELECTED, chatting: false };
    case "chooseFlow":
      return {
        ...state,
        ...NOTHING_SELECTED,
        group: action.group === undefined ? state.group : action.group,
        flow: action.flow,
        telling: true,
        playing: true,
        step: 0,
      };
    case "goTo":
      return { ...state, ...NOTHING_SELECTED, telling: true, step: action.step };
    case "toggleGroup":
      if (state.group === action.group) return { ...atRest(state), ...NOTHING_SELECTED };
      return boardReducer(state, { type: "chooseFlow", flow: 0, group: action.group });
    case "togglePlay":
      return { ...state, ...NOTHING_SELECTED, telling: true, playing: !state.playing };
    case "stepped":
      return state.step === action.step ? state : { ...state, step: action.step };
    case "ended":
      return { ...state, playing: false };
    case "stopTelling":
      return atRest(state);
  }
}
