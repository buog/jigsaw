import type { Branches } from "../../shared/changes";
import { ask, git, isHalfway } from "./local-git";

/** Large projects have many files to write. Stopping git halfway would leave a mess. */
const SWITCH_TIME_LIMIT_MS = 300_000;

/** The branches of a folder, those with the newest commits first. */
export async function branchesOf(root: string): Promise<Branches> {
  const refs = (...where: string[]) =>
    ask(root, "for-each-ref", "--sort=-committerdate", "--format=%(refname)%09%(symref)", ...where).then(
      (out) =>
        out.split("\n").flatMap((line) => {
          const [ref, pointsTo] = line.split("\t");
          // Such as origin/HEAD, which only says which branch is the main one.
          return ref && !pointsTo ? ref : [];
        }),
    );
  const [local, remote, remotes, status] = await Promise.all([
    refs("refs/heads"),
    refs("refs/remotes"),
    ask(root, "remote"),
    ask(root, "status", "--porcelain"),
  ]);
  const here = local.map((ref) => ref.replace("refs/heads/", ""));
  const names = remotes.split("\n").filter(Boolean);
  const there = remote.flatMap((ref) => {
    const id = ref.replace("refs/remotes/", "");
    // The name of a remote may have a slash in it too.
    const from = names.find((name) => id.startsWith(`${name}/`));
    const name = from && id.slice(from.length + 1);
    return name && !here.includes(name) ? { id, name } : [];
  });
  return { here, there, unfinished: status !== "" };
}

/**
 * Puts the folder on another branch. What is not committed comes along, and git refuses if it is in the way. The
 * project's own hooks are not run, because they are code of the project.
 */
export async function switchBranch(root: string, id: string) {
  if (await isHalfway(root))
    throw new Error("Git is in the middle of a merge or rebase. Finish that first, then switch.");
  const { here, there } = await branchesOf(root);
  const remote = there.find((branch) => branch.id === id);
  if (!here.includes(id) && !remote) throw new Error("This branch is gone. Open the list again.");
  // Without a branch, nothing would lead back to them.
  const lost = await ask(
    root,
    ...["rev-list", "--max-count=1", "HEAD", "--not", "--branches", "--tags", "--remotes"],
  );
  if (lost)
    throw new Error("Your last commits are on no branch. Make one for them in your terminal, then switch.");
  // An ignored file, such as one with passwords, is not replaced either.
  const how = ["-c", "core.hooksPath=/dev/null", "switch", "-q", "--no-guess", "--no-overwrite-ignore"];
  const to = remote ? ["--track", "-c", remote.name, `refs/remotes/${id}`] : [id];
  try {
    await git(root, [...how, ...to], SWITCH_TIME_LIMIT_MS);
  } catch (cause) {
    const text = String((cause as { stderr?: string }).stderr || cause);
    if (/would be overwritten|would be removed|would lose/i.test(text))
      throw new Error("Your unfinished changes are in the way. Commit or stash them, then switch again.", {
        cause,
      });
    if (/worktree|already checked out/i.test(text))
      throw new Error("This branch is open in another folder already.", { cause });
    if (/index\.lock/i.test(text))
      throw new Error("Git is busy with something else. Try again in a moment.", { cause });
    throw new Error("Could not switch. Try it in your terminal to see why.", { cause });
  }
}
