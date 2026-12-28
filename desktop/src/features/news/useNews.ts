import { useCallback, useEffect, useState } from "react";
import { changesSince, newestOf, type News } from "@shared/changes";
import { call } from "@/lib/helper";
import { useSettings } from "../settings/useSettings";

const LOOK_EVERY_MS = 60_000;
const UPDATING_POLL_MS = 2000;

/** What was merged since the person last looked at a project. Keeps looking while the project is on screen. */
export function useNews(project: string, board: string) {
  const look = useSettings().settings?.followGitHub;
  const [news, setNews] = useState<News | null>(null);
  const key = `seen-changes ${project}`;
  /** Stays the same during a visit, so what is new does not vanish while it is being read. */
  const [since, setSince] = useState(() => localStorage.getItem(key));
  const [told, setTold] = useState(since);

  const ask = useCallback(async () => {
    if (look === undefined) return;
    // Without internet there is simply nothing new.
    const next = await call("follow", { board, look }).catch(() => null);
    if (!next) return;
    setNews((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    if (localStorage.getItem(key) !== null) return;
    // Seen for the first time, so nothing on it is new.
    localStorage.setItem(key, newestOf(next));
    setSince(newestOf(next));
    setTold(newestOf(next));
  }, [board, look, key]);

  const updating = !!news?.updating;
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- only sets state after the helper replies
    void ask();
    const timer = setInterval(() => void ask(), updating ? UPDATING_POLL_MS : LOOK_EVERY_MS);
    const onFocus = () => void ask();
    addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      removeEventListener("focus", onFocus);
    };
  }, [ask, updating]);

  const newest = news && newestOf(news);
  const markTold = useCallback(() => {
    if (!newest) return;
    localStorage.setItem(key, newest);
    setTold(newest);
  }, [newest, key]);

  const changes = news?.changes ?? [];
  const fresh = since === null ? [] : changesSince(changes, since);
  return {
    updating,
    changes,
    /** Those since the last visit. */
    fresh,
    /** How many of them the person was not shown yet. */
    untold: told === null ? 0 : Math.min(fresh.length, changesSince(changes, told).length),
    markTold,
  };
}
export type ProjectNews = ReturnType<typeof useNews>;
