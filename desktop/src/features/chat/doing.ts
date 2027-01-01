const NOW: Record<string, string> = {
  Read: "Reading",
  Looked: "Looking",
  Searched: "Searching",
  Ran: "Running",
  Changed: "Changing",
  Deleted: "Deleting",
};
const DID = new RegExp(`^(${Object.keys(NOW).join("|")}) `);

/** A step in the words for while it happens: "Read jobs.ts" is then "Reading jobs.ts". */
export const whileDoing = (step: string) => step.replace(DID, (word) => `${NOW[word.trim()]} `);

/** How long something has taken so far: "18s", "2m 5s". */
export function tookSoFar(startedAt: number, now: number) {
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

/** How much Claude has written so far: "850 tokens", "1.2k tokens". */
export const wroteSoFar = (tokens: number) =>
  `${tokens < 1000 ? tokens : `${(tokens / 1000).toFixed(1)}k`} tokens`;
