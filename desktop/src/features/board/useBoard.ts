import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "@shared/errors";
import type { BoardStatus, OuterBoard } from "@shared/protocol";
import { call } from "@/lib/helper";
import { useDrawings } from "../drawing/useDrawings";
import { reuseBoards } from "./known-boards";

const POLL_MS = 1000;
/** Nobody waits for what is drawn in the background. */
const AHEAD_POLL_MS = 5000;
// Shared, so a board without these does not look changed on every render.
const NO_PARTS: string[] = [];
const NO_OUTER: OuterBoard[] = [];

/** Loads a board, drawing it first if it has never been drawn, and follows the drawing until it is done. */
export function useBoard(
  id: string,
  /** Whether the project is catching up with GitHub, which can change this board at any time. */
  updating: boolean,
) {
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

  const draw = useCallback(async () => {
    try {
      await call("draw", { board: id, again: false });
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id, refresh]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- only sets state after the helper replies
    void draw();
  }, [draw]);

  // An update or a drawing that starts or finishes can change this board, or which of its insides are drawn.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- only sets state after the helper replies
    void refresh();
  }, [revision, updating, refresh]);

  // Redrawing a repository removes what was drawn inside it, which may be what is on screen.
  const hadBoard = useRef(false);
  useEffect(() => {
    if (!status) return;
    const removed = hadBoard.current && !status.board && !status.job;
    hadBoard.current = !!status.board;
    // oxlint-disable-next-line react/set-state-in-effect -- only sets state after the helper replies
    if (removed) void draw();
  }, [status, draw]);

  const working = status?.job?.state === "working";
  const busy = working || !!status?.drawingInside?.length;
  const wait = busy ? POLL_MS : status?.drawingAhead || updating ? AHEAD_POLL_MS : null;
  useEffect(() => {
    if (!wait) return;
    const timer = setInterval(() => void refresh(), wait);
    return () => clearInterval(timer);
  }, [wait, refresh]);

  return {
    board: status?.board ?? null,
    damaged: !!status?.damaged,
    drawnInside: status?.drawnInside ?? NO_PARTS,
    drawingInside: status?.drawingInside ?? NO_PARTS,
    outer: status?.outer ?? NO_OUTER,
    job: working ? status.job! : null,
    error: error || status?.job?.error || "",
  };
}
