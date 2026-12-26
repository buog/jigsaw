import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { rootId } from "@shared/board-id";
import { errorMessage } from "@shared/errors";
import { call } from "@/lib/helper";
import type { BoardPlace } from "../navigation/history";
import type { Navigation } from "../navigation/useNavigation";
import { failedDrawing, toDrawing, withDrawing, withoutDrawing, type Drawing } from "./drawing";
import { DrawingsContext, type Drawings } from "./useDrawings";

const POLL_MS = 1000;

/** How a drawing is going. Not being able to tell counts as failed. */
async function check(place: BoardPlace, before?: () => Promise<unknown>): Promise<Drawing> {
  try {
    await before?.();
    return toDrawing(place, await call("progress", { board: place.id }));
  } catch (e) {
    return failedDrawing(place, errorMessage(e));
  }
}

/** Follows every drawing for the whole app, so they carry on while people browse. */
export function DrawingsProvider({ navigation, children }: { navigation: Navigation; children: ReactNode }) {
  const [all, setAll] = useState<Drawing[]>([]);
  const [shownId, setShownId] = useState<string | null>(null);
  // Replies arrive later, when the person may have moved on.
  const latest = useRef({ navigation, shownId });
  useLayoutEffect(() => {
    latest.current = { navigation, shownId };
  });

  const arrive = useCallback((place: BoardPlace) => {
    setAll((now) => withoutDrawing(now, place.id));
    setShownId(null);
    latest.current.navigation.goTo(place);
  }, []);

  const start = useCallback(
    async (place: BoardPlace, again: boolean) => {
      const drawing = await check(place, () => call("draw", { board: place.id, again }));
      if (drawing.state === "ready") return arrive(place);
      setAll((now) => withDrawing(now, drawing));
      setShownId(place.id);
    },
    [arrive],
  );

  const follow = useCallback(
    async (place: BoardPlace) => {
      const next = await check(place);
      const { navigation: nav, shownId: open } = latest.current;
      if (next.state === "ready" && open === place.id) return arrive(place);
      // Already looking at it, so there is nothing to announce.
      if (next.state === "ready" && nav.place.id === place.id)
        return setAll((now) => withoutDrawing(now, place.id));
      setAll((now) => (now.some((d) => d.place.id === place.id) ? withDrawing(now, next) : now));
    },
    [arrive],
  );

  useEffect(() => {
    const working = all.filter((d) => d.state === "working");
    if (!working.length) return;
    // Set again after every reply, so slow replies never pile up.
    const timer = setTimeout(() => working.forEach((d) => void follow(d.place)), POLL_MS);
    return () => clearTimeout(timer);
  }, [all, follow]);

  const drawings = useMemo<Drawings>(
    () => ({
      all,
      shown: all.find((d) => d.place.id === shownId) ?? null,
      revision: all.map((d) => `${d.place.id} ${d.state}`).join(),
      open: (place) => start(place, false),
      redraw: (place) => start(place, true),
      async remove(projectId, next) {
        await call("remove", { board: projectId });
        setAll((now) => now.filter((d) => rootId(d.place.id) !== projectId));
        latest.current.navigation.forget(projectId, next);
      },
      show: setShownId,
      hide: () => setShownId(null),
      dismiss(id) {
        setAll((now) => withoutDrawing(now, id));
        setShownId((shown) => (shown === id ? null : shown));
      },
    }),
    [all, shownId, start],
  );
  return <DrawingsContext value={drawings}>{children}</DrawingsContext>;
}
