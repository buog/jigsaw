/** One place on the way to what is on screen. The last one is where you are. */
export type Crumb = { label: string; onSelect(): void };

/** The way to a board from its project: every part gone into. Groups are only labels, so they are not on it. */
export const pathTo = (names: string[], goToLevel: (level: number) => void): Crumb[] =>
  names.map((label, i) => ({ label, onSelect: () => goToLevel(i + 1) }));
