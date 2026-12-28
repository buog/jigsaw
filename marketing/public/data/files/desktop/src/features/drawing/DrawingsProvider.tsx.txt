import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isInside, rootId } from "@shared/board-id";
import { errorMessage } from "@shared/errors";
import { call } from "@/lib/helper";
import type { BoardPlace } from "../navigation/history";
import type { Navigation } from "../navigation/useNavigation";
import { failedDrawing, toDrawing, withDrawing, withoutDrawing, type Drawing } from "./drawing";
import { DrawingsContext, type Drawings } from "./useDrawings";

const POLL_MS = 1000;

/** How a drawing is going, or null once it is done. Not being able to tell counts as failed. */
async function check(place: BoardPlace, before?: () => Promise<unknown>): Promise<Drawing | null> {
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
  const [stopped, setStopped] = useState(0);
  // Replies arrive later, when the person may have moved on.
  const latest = useRef(navigation);
  useLayoutEffect(() => {
    latest.current = navigation;
  });

  const start = useCallback(async (place: BoardPlace, again: boolean) => {
    const drawing = await check(place, () => call("draw", { board: place.id, again }));
    setAll((now) => (drawing ? withDrawing(now, drawing) : withoutDrawing(now, place.id)));
    // A new project has no board to stay on, so its own page shows how it is going.
    if (!drawing || (!again && !isInside(place.id))) latest.current.goTo(place);
    else setShownId(drawing.state === "failed" ? place.id : null);
  }, []);

  const follow = useCallback(async (place: BoardPlace) => {
    const next = await check(place);
    // It may have been stopped in the meantime.
    setAll((now) => {
      if (!next) return withoutDrawing(now, place.id);
      return now.some((d) => d.place.id === place.id) ? withDrawing(now, next) : now;
    });
  }, []);

  useEffect(() => {
    const working = all.filter((d) => d.state === "working");
    if (!working.length) return;
    // Set again after every reply, so slow replies never pile up.
    const timer = setTimeout(() => working.forEach((d) => void follow(d.place)), POLL_MS);
    return () => clearTimeout(timer);
  }, [all, follow]);

  const forget = useCallback((id: string) => {
    setAll((now) => withoutDrawing(now, id));
    setShownId((shown) => (shown === id ? null : shown));
  }, []);

  const drawings = useMemo<Drawings>(
    () => ({
      all,
      shown: all.find((d) => d.state === "failed" && d.place.id === shownId) ?? null,
      revision: `${stopped} ${all.map((d) => `${d.place.id} ${d.state}`).join()}`,
      open: (place) => start(place, false),
      redraw: (place) => start(place, true),
      async remove(projectId, next) {
        await call("remove", { board: projectId });
        setAll((now) => now.filter((d) => rootId(d.place.id) !== projectId));
        latest.current.forget(projectId, next);
      },
      show: setShownId,
      dismiss: forget,
      async stop(id) {
        // First, so the end of the drawing is not taken for a failure.
        forget(id);
        await call("cancel", { board: id });
        // Only now can boards on screen see that it is gone.
        setStopped((times) => times + 1);
      },
    }),
    [all, shownId, stopped, start, forget],
  );
  return <DrawingsContext value={drawings}>{children}</DrawingsContext>;
}
