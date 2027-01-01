/** Things worth knowing that nothing on screen gives away. */
export const HINTS = {
  zoom: { keys: ["⌘", "scroll"], text: "to zoom" },
  find: { keys: ["⌘", "F"], text: "to find any part" },
  walk: { keys: ["⌥", "arrow"], text: "to go to the next part" },
  inside: { keys: ["⌘", "↩"], text: "to look inside" },
  steps: { keys: ["←", "→"], text: "to go step by step" },
} satisfies Record<string, { keys: string[]; text: string }>;
export type HintId = keyof typeof HINTS;

/** What a person is doing on a board. */
export type Situation = {
  telling: boolean;
  /** Whether a part is open, and whether its inside is ready to look at. */
  selected: boolean;
  hasInside: boolean;
};

/** How often each was shown. One that a person used is never shown again. */
export type Shown = Partial<Record<HintId, number>>;
export const USED = 1000;
/** Someone who did not take it up by then does not want it. */
const MAX_TIMES = 3;

/** What to tell in this situation, if anything: the first that is still new. */
export function hintFor({ telling, selected, hasInside }: Situation, shown: Shown): HintId | null {
  const useful: HintId[] = telling
    ? ["steps"]
    : selected
      ? hasInside
        ? ["inside", "walk"]
        : ["walk"]
      : ["zoom", "find"];
  return useful.find((id) => (shown[id] ?? 0) < MAX_TIMES) ?? null;
}
