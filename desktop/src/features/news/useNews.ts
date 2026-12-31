import { useCallback, useEffect, useState } from "react";
import { isInside } from "@shared/board-id";
import { changesSince, newestOf, type Change, type News } from "@shared/changes";
import { call } from "@/lib/helper";
import { useSettings } from "../settings/useSettings";
import { useTask } from "../setup/useTask";

/** Coming back to the window looks right away, so this is only for someone who has it beside their editor. */
const LOOK_EVERY_MS = 60_000;
const UPDATING_POLL_MS = 2000;

/** Up to which change a person knows a branch: when they came to it, and by now. */
type Seen = { key: string; since: string; told: string };

/** The branch, and what changed on it since the person last looked. Keeps looking while the project is on screen. */
export function useNews(project: string, board: string) {
  const follow = useSettings().settings?.followCode;
  /** Not there while it is being looked up. */
  const [found, setFound] = useState<{ board: string; news: News | "no git" | null }>();
  const noGit = found?.news === "no git";
  const news = found && found.news !== "no git" ? found.news : null;
  const [seen, setSeen] = useState<Seen | null>(null);

  const ask = useCallback(async () => {
    if (follow === undefined) return;
    // If it cannot be told, there is simply nothing new.
    const next = await call("news", { board, follow }).catch(() => null);
    const answer = { board, news: next };
    setFound((now) => (JSON.stringify(now) === JSON.stringify(answer) ? now : answer));
    if (!next || next === "no git") return;
    const key = `seen-changes ${project} ${next.branch}`;
    // Seen for the first time, so nothing on it is new.
    const since = localStorage.getItem(key) ?? newestOf(next);
    localStorage.setItem(key, since);
    // Stays the same during a visit, so what is new does not vanish while it is being read.
    setSeen((now) => (now?.key === key ? now : { key, since, told: since }));
  }, [project, board, follow]);

  const updating = !!news?.updating;
  const soon = updating || !!news?.sorting;
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- only sets state after the helper replies
    void ask();
    // Nobody sees a hidden window.
    const timer = setInterval(() => !document.hidden && void ask(), soon ? UPDATING_POLL_MS : LOOK_EVERY_MS);
    const onFocus = () => !document.hidden && void ask();
    addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(timer);
      removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [ask, soon]);

  const catchUp = useTask(() => call("catchUp", { board }).then(ask));
  const startGit = useTask(() => call("startGit", { board }).then(ask));

  const newest = news && newestOf(news);
  const markTold = useCallback(() => {
    if (newest) setSeen((now) => now && { ...now, told: newest });
  }, [newest]);
  useEffect(() => {
    if (seen) localStorage.setItem(seen.key, seen.told);
  }, [seen]);

  const changes = news?.changes ?? [];
  const fresh = seen ? changesSince(changes, seen.since) : [];
  const isFresh = (change: Change) => fresh.some(({ sha }) => sha === change.sha);
  // Those that touched the board on screen. The answer may still be about the one before it.
  const here = isInside(board) ? (found?.board === board && news?.inside) || [] : changes;
  return {
    /** False if nothing can be told, not even why. */
    exists: !found || !!found.news,
    /** Whether this is a folder that does not use git, so it has no history. */
    noGit,
    startGit,
    now: news,
    updating,
    /** The changes that touched the board on screen, in two lists: those since the last visit, and those before. */
    fresh: here.filter(isFresh),
    earlier: here.filter((change) => !isFresh(change)),
    /** How many of all new ones the person was not shown yet. */
    untold: seen ? Math.min(fresh.length, changesSince(changes, seen.told).length) : 0,
    markTold,
    catchUp,
    lookAgain: ask,
  };
}
export type ProjectNews = ReturnType<typeof useNews>;
