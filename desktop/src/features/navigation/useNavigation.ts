import { useEffect, useMemo, useState } from "react";
import { useShortcuts } from "@/lib/useShortcuts";
import {
  currentPlace,
  forget,
  HOME,
  placeAtLevel,
  projectPlace,
  startHistory,
  travel,
  visit,
  type History,
  type Place,
} from "./history";

const STORAGE_KEY = "history";
const PROJECT_KEY = "project";

/** Back and forward between boards, like a browser or Finder window. */
export function useNavigation() {
  const [history, setHistory] = useState(restore);
  useEffect(() => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history)), [history]);

  const { id } = currentPlace(history);
  useEffect(() => {
    localStorage.setItem(PROJECT_KEY, JSON.stringify(id ? projectPlace(id) : HOME));
  }, [id]);

  const navigation = useMemo(() => {
    const place = currentPlace(history);
    return {
      place,
      direction: history.direction,
      canGoBack: history.at > 0,
      canGoForward: history.at < history.places.length - 1,
      goTo: (next: Place) => setHistory((h) => visit(h, next)),
      forget: (projectId: string, next: Place) => setHistory((h) => forget(h, projectId, next)),
      goBack: () => setHistory((h) => travel(h, -1)),
      goForward: () => setHistory((h) => travel(h, 1)),
      /** Out to an outer board, and to a part on it if given. Does nothing at the repository itself. */
      goToLevel(level: number, target?: string) {
        if (level >= 1 && level < place.names.length) this.goTo(placeAtLevel(place, level, target));
      },
    };
  }, [history]);

  useShortcuts({ "cmd+[": navigation.goBack, "cmd+]": navigation.goForward });
  return navigation;
}
export type Navigation = ReturnType<typeof useNavigation>;

/** Forgets where the person left off, so the window opens on the home screen next. */
export function startAtHome() {
  sessionStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem(PROJECT_KEY);
}

/** Opens where the person left off. The very first time, that is the home screen. */
function restore(): History {
  const saved = read<History>(sessionStorage, STORAGE_KEY);
  if (saved && currentPlace(saved)) return saved;
  return startHistory(read<Place>(localStorage, PROJECT_KEY) ?? HOME);
}

function read<T>(storage: Storage, key: string): T | null {
  try {
    return JSON.parse(storage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
