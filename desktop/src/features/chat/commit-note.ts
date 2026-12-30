import type { CommitPlan } from "@shared/chat";

/** What to know before committing, in a few short sentences. */
export function commitNote({ branch, files, mixed, to, earlier, skipsChecks }: CommitPlan) {
  if (!files.length) return "All of this is in a commit on this branch.";
  const along = earlier && ` with ${earlier === 1 ? "1 earlier commit" : `${earlier} earlier commits`}`;
  return [
    `Goes on ${branch}. ${mixed.length ? "Your changes in other files" : "Your other changes"} are left out.`,
    to && `Pushing sends it to ${to}${along || ""}.`,
    skipsChecks && "The checks this project runs on a commit are skipped.",
  ]
    .filter(Boolean)
    .join(" ");
}
