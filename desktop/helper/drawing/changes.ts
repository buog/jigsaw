import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Board } from "../../shared/board";
import { isFolder } from "../../shared/board-id";
import type { Change } from "../../shared/changes";
import { groupCommits, type Group } from "../claude/group-commits";
import { filesIn, recentCommits } from "../storage/commits";
import { unpushed } from "../storage/local-git";
import { groupsFile } from "../storage/paths";
import { changesOn } from "./quoted";

const MAX_GROUPS = 300;
const TRY_AGAIN_AFTER_MS = 30 * 60_000;

/** What changed lately in a project, newest first. Commits that belong together are one change. */
export async function changesOf(root: string, board: Board, dir: string): Promise<Change[]> {
  return grouped(await commitsOf(root, board, dir), await loadGroups(root));
}

/** The same, one for each commit. */
async function commitsOf(root: string, board: Board, dir: string): Promise<Change[]> {
  if (!isFolder(root)) return board.changes ?? [];
  const [commits, local] = await Promise.all([recentCommits(dir), unpushed(dir)]);
  return changesOn(board, commits).map((change) =>
    local.has(change.sha) ? { ...change, local: true } : change,
  );
}

const loadGroups = (root: string): Promise<Group[]> =>
  readFile(groupsFile(root), "utf8")
    .then((text) => JSON.parse(text) as Group[])
    .catch(() => []);

/** The group that starts at this place in the list. The history may end, or have moved on, halfway through one. */
const groupAt = (commits: Change[], at: number, groups: Group[]) =>
  groups.findLast(({ shas }) =>
    shas.every((sha, i) => (at + i < commits.length ? commits[at + i].sha === sha : i > 0)),
  );

export function grouped(commits: Change[], groups: Group[]): Change[] {
  const changes: Change[] = [];
  for (let at = 0; at < commits.length;) {
    const group = groupAt(commits, at, groups);
    const members = commits.slice(at, at + (group?.shas.length ?? 1));
    changes.push(group ? together(members, group.title) : members[0]);
    at += members.length;
  }
  return changes;
}

function together(members: Change[], title: string): Change {
  const [newest] = members;
  if (members.length === 1) return { ...newest, title, commits: [newest.title] };
  return {
    sha: newest.sha,
    before: members[members.length - 1].before,
    title,
    at: newest.at,
    parts: [...new Set(members.flatMap(({ parts }) => parts))],
    commits: members.map((commit) => commit.title),
    shas: members.map(({ sha }) => sha),
    ...(members.some(({ local }) => local) ? { local: true } : {}),
  };
}

const sorting = new Set<string>();
/** The newest commit that could not be sorted, and when. */
const failed = new Map<string, { sha: string; at: number }>();
export const isSorting = (root: string) => sorting.has(root);

/** Starts sorting commits into changes if some are new here. Done in the background, and once for each. */
export function startSorting(root: string, board: Board, dir: string, changes: Change[]) {
  const last = changes.findLastIndex((change) => !change.commits);
  if (last < 0 || sorting.has(root)) return;
  const newest = changes[0].sha;
  const before = failed.get(root);
  if (before?.sha === newest && Date.now() - before.at < TRY_AGAIN_AFTER_MS) return;
  sorting.add(root);
  // What came right before may turn out to be the start of the same change.
  void sort(root, board, dir, changes.slice(0, last + 2))
    .then(() => failed.delete(root))
    // The commits are then listed one by one.
    .catch(() => failed.set(root, { sha: newest, at: Date.now() }))
    .finally(() => sorting.delete(root));
}

async function sort(root: string, board: Board, dir: string, changes: Change[]) {
  const commits = new Map((await commitsOf(root, board, dir)).map((commit) => [commit.sha, commit]));
  const names = new Map(board.parts.map(({ id, name }) => [id, name]));
  const toSort = changes.flatMap((change) =>
    (change.shas ?? [change.sha]).map(async (sha) => {
      const { before = "", title, parts } = commits.get(sha) ?? change;
      return {
        sha,
        title,
        parts: parts.map((id) => names.get(id) ?? id),
        files: await filesIn(dir, before, sha),
        shownAs: change.commits && change.title,
      };
    }),
  );
  const found = await groupCommits(dir, board.summary, await Promise.all(toSort));
  // A later group wins, so those made before stay for when an older commit is checked out.
  await saveGroups(root, [...(await loadGroups(root)), ...found.toReversed()].slice(-MAX_GROUPS));
}

/** Written to one side first, so a crash never leaves half a file. */
async function saveGroups(root: string, groups: Group[]) {
  const file = groupsFile(root);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, JSON.stringify(groups));
  await rename(`${file}.tmp`, file);
}
