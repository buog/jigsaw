import type { Stage } from "@shared/board";
import { isInside, rootId } from "@shared/board-id";
import type { Progress } from "@shared/protocol";
import type { BoardPlace } from "../navigation/history";

/** A board Claude is making or could not make, and where to go to see it. */
export type Drawing = {
  place: BoardPlace;
  state: "working" | "failed";
  startedAt: number;
  stage: Stage;
  filesRead: number;
  error: string;
};

export const nameOf = ({ place }: Drawing) => place.names[place.names.length - 1];

/** Null once it is done, since there is nothing left to follow. */
export function toDrawing(place: BoardPlace, { job, drawn }: Progress): Drawing | null {
  const { startedAt = 0, stage = "reading", filesRead = 0 } = job ?? {};
  const base = { place, startedAt, stage, filesRead, error: "" };
  if (job?.state === "working") return { ...base, state: "working" };
  if (!job && drawn) return null;
  return { ...base, state: "failed", error: job?.error ?? "The drawing stopped before it was finished." };
}

export const failedDrawing = (place: BoardPlace, error: string): Drawing => ({
  place,
  state: "failed",
  startedAt: 0,
  stage: "reading",
  filesRead: 0,
  error,
});

/** Replaces the drawing of the same board, or adds it at the end. */
export function withDrawing(all: Drawing[], next: Drawing): Drawing[] {
  const known = all.some((d) => d.place.id === next.place.id);
  return known ? all.map((d) => (d.place.id === next.place.id ? next : d)) : [...all, next];
}

export const withoutDrawing = (all: Drawing[], id: string) => all.filter((d) => d.place.id !== id);

/** The drawings of the project a board belongs to. Outside any project, all of them. */
export const drawingsIn = (all: Drawing[], boardId: string | null) =>
  boardId ? all.filter((d) => rootId(d.place.id) === rootId(boardId)) : all;

/** Projects being drawn for the first time, which are not among the known ones yet. */
export const newProjects = (all: Drawing[], known: { id: string }[]) =>
  all.filter(({ place }) => !isInside(place.id) && !known.some((p) => p.id === place.id));

/** What one icon should say about several drawings: that one failed, or else that work goes on. */
export const overallState = (all: Drawing[]): Drawing["state"] =>
  all.some(({ state }) => state === "failed") ? "failed" : "working";

export function elapsedSince(startedAt: number, now = Date.now()) {
  const seconds = Math.max(0, Math.round((now - startedAt) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
