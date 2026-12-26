import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "@shared/errors";
import type { BoardStatus, OuterBoard } from "@shared/protocol";
import { call } from "@/lib/helper";
import { useDrawings } from "../drawing/useDrawings";
import { reuseBoards } from "./known-boards";

const POLL_MS = 1000;
// Shared, so a board without these does not look changed on every render.
const NO_PARTS: string[] = [];
const NO_OUTER: OuterBoard[] = [];

/** Loads a board, drawing it first if it has never been drawn, and follows the drawing until it is done. */
export function useBoard(id: string) {
  const [status, setStatus] = useState<BoardStatus | null>(null);
  const [error, setError] = useState("");
  const { revision } = useDrawings();

  const refresh = useCallback(async () => {
    try {
      const next = await call("status", { board: id });
      setStatus((previous) => reuseBoards(id, previous, next));
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  const draw = useCallback(
    async (again: boolean) => {
      try {
        await call("draw", { board: id, again });
        await refresh();
      } catch (e) {
        setError(errorMessage(e));
      }
    },
    [id, refresh],
  );

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- only sets state after the helper replies
    void draw(false);
  }, [draw]);

  // A drawing that starts or finishes can change this board, or which of its insides are drawn.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- only sets state after the helper replies
    void refresh();
  }, [revision, refresh]);

  const working = status?.job?.state === "working";
  const busy = working || !!status?.drawingInside?.length;
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [busy, refresh]);

  return {
    board: status?.board ?? null,
    drawnInside: status?.drawnInside ?? NO_PARTS,
    drawingInside: status?.drawingInside ?? NO_PARTS,
    outer: status?.outer ?? NO_OUTER,
    job: working ? status.job! : null,
    error: error || status?.job?.error || "",
    retry: () => void draw(true),
  };
}
