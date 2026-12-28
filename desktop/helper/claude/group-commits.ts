import { z } from "zod";
import { brokenGroups } from "../drawing/rules";
import { GROUP_COMMITS, groupRequest } from "./prompts";
import { askFor } from "./submit";

/** A commit to sort, newest first in a list. */
export type ToSort = {
  sha: string;
  title: string;
  parts: string[];
  files: string[];
  /** The change it is shown under now. */
  shownAs?: string;
};
/** Commits in a row that make one change, newest first. */
export type Group = { title: string; shas: string[] };

const shape = {
  changes: z.array(
    z.object({
      title: z.string().describe("What is different now, in at most 9 plain words"),
      commits: z
        .array(z.number().int())
        .min(1)
        .describe("The numbers of its commits, all next to each other"),
    }),
  ),
};

/** Has Claude put commits that belong together into one change, and say what changed. */
export const groupCommits = (root: string, summary: string, commits: ToSort[]): Promise<Group[]> =>
  askFor({
    root,
    system: GROUP_COMMITS,
    prompt: groupRequest(summary, commits),
    tool: { name: "submit_changes", about: "Submit the changes, newest first.", shape },
    check: ({ changes }) => brokenGroups(commits.length, changes),
    // A clumsy title is better than none, but every commit must be there once.
    accept: ({ changes }) =>
      brokenGroups(commits.length, changes, { titles: false }).length
        ? null
        : changes.map(({ title, commits: numbers }) => ({
            title,
            shas: numbers.map((n) => commits[n - 1].sha),
          })),
    failure: "Claude could not sort the commits.",
  });
