/** One thing that was merged, or committed straight to the main branch. */
export type Change = {
  sha: string;
  title: string;
  at: string;
  /** The parts of the project's board whose code it touched. */
  parts: string[];
};

/** Where a project stands compared to GitHub. */
export type News = {
  /** The commit its board shows. */
  sha: string;
  /** Newest first. */
  changes: Change[];
  /** Whether it is being brought up to date. */
  updating: boolean;
};

/** The newest commit a person can know of by now. */
export const newestOf = ({ sha, changes }: News) => changes[0]?.sha ?? sha;

/** What came after a commit. If that is too long ago to be listed, everything did. */
export function changesSince(changes: Change[], sha: string) {
  const at = changes.findIndex((change) => change.sha === sha);
  return at < 0 ? changes : changes.slice(0, at);
}
