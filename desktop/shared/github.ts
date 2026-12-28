/** The page of a repository on GitHub, from what git calls its remote. Null for anywhere else. */
export function githubPage(remote: string): string | null {
  const [, repo] =
    /^(?:https?:\/\/(?:[^/@]*@)?|ssh:\/\/git@|git@)github\.com[/:]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/i.exec(
      remote.trim(),
    ) ?? [];
  return repo ? `https://github.com/${repo}` : null;
}

/** Where to read about a change: its pull request, its commit, or everything between two commits. */
export function changePage(site: string, { sha, pr, since }: { sha: string; pr?: number; since?: string }) {
  if (pr) return `${site}/pull/${pr}`;
  return since ? `${site}/compare/${since}...${sha}` : `${site}/commit/${sha}`;
}
