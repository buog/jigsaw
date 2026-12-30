const NOW: Record<string, string> = { Read: "Reading", Changed: "Changing", Deleted: "Deleting" };

/** A step in the words for while it happens: "Read jobs.ts" is then "Reading jobs.ts". */
export const whileDoing = (step: string) =>
  step.replace(/^(Read|Changed|Deleted) /, (word) => `${NOW[word.trim()]} `);

/** How long something has taken so far: "18s", "2m 5s". */
export function tookSoFar(startedAt: number, now: number) {
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
