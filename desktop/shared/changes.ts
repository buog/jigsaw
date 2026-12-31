/** One thing that changed: a pull request, a commit, or a few in a row that belong together. */
export type Change = {
  /** Its newest commit. */
  sha: string;
  /** The commit before it. */
  before?: string;
  title: string;
  /** The number of its pull request, if it had one. */
  pr?: number;
  /** Set when it is only on this computer so far. */
  local?: true;
  at: string;
  /** The parts whose code it touched. */
  parts: string[];
  /** What its commits were called, newest first. Set once Claude has sorted them and given the change its title. */
  commits?: string[];
  /** All its commits, if there is more than one. */
  shas?: string[];
};

/** Where the code of a project stands. */
export type News = {
  branch: string;
  /** Its page on GitHub, if it has one. */
  site?: string;
  /** The commit its board shows. */
  sha: string;
  /** Newest first. */
  changes: Change[];
  /** When the inside of a part is on screen: the changes that touched it, with the parts in there. */
  inside?: Change[];
  /** Whether the board on screen is being brought up to date. */
  updating: boolean;
  /** Whether new commits are being sorted into changes. */
  sorting?: boolean;
  /** "behind" if the board shows older code than there is, "pull" if the person's own folder is older than GitHub. */
  status: "latest" | "behind" | "pull" | "unknown";
};

/** The branches a person's own folder can be put on, those with the newest commits first. */
export type Branches = {
  here: string[];
  /** Those that are only where the project was pushed to, as far as this computer knows. */
  there: { id: string; name: string }[];
  /** Whether something is not committed yet. It comes along. */
  unfinished: boolean;
};

/** The newest commit a person can know of by now. */
export const newestOf = ({ sha, changes }: News) => changes[0]?.sha ?? sha;

/** What came after a commit. If that is too long ago to be listed, everything did. */
export function changesSince(changes: Change[], sha: string) {
  const at = changes.findIndex((change) => change.sha === sha || change.shas?.includes(sha));
  // Halfway through a change, the rest of it is still new.
  return at < 0 ? changes : changes.slice(0, changes[at].sha === sha ? at : at + 1);
}
