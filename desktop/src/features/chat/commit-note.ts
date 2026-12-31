import type { CommitPlan } from "@shared/chat";

/** What to know before committing, in a few short sentences. */
export function commitNote({ branch, files, mixed, secret, to, earlier, skipsChecks }: CommitPlan) {
  if (!files.length) return "All of this is in a commit on this branch.";
  const along = earlier && ` with ${earlier === 1 ? "1 earlier commit" : `${earlier} earlier commits`}`;
  const others = mixed.length ? "Your changes in other files are" : "Your other changes are";
  return [
    `Goes on ${branch}.`,
    secret ? "What you do not tick stays as it is." : `${others} left out.`,
    secret?.length && "Files that may hold a password or key are not ticked.",
    to && `Pushing sends it to ${to}${along || ""}.`,
    skipsChecks && "The checks this project runs on a commit are skipped.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** The files to commit unless the person says otherwise: those that were asked for or else all, without secrets. */
export const tickedAtFirst = ({ files, secret = [] }: CommitPlan, asked = files) =>
  files.filter((file) => asked.includes(file) && !secret.includes(file));
