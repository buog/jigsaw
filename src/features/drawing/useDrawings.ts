import { createContext, useContext } from "react";
import type { BoardPlace, Place } from "../navigation/history";
import type { Drawing } from "./drawing";

export type Drawings = {
  all: Drawing[];
  /** The failed one whose reason is on screen. */
  shown: Drawing | null;
  /** Changes when a drawing starts, finishes or is put away. */
  revision: string;
  /** Goes to a board. The inside of a part that was never drawn is drawn first, and the person stays where they are. */
  open(place: BoardPlace): Promise<void>;
  /** Draws a board again, keeping the old one until the new one is finished. */
  redraw(place: BoardPlace): Promise<void>;
  /** Removes a project with everything drawn of it, then goes to `next`. */
  remove(projectId: string, next: Place): Promise<void>;
  /** Shows why a drawing failed. */
  show(id: string): void;
  dismiss(id: string): void;
  /** Stops a drawing. A board that was being redrawn stays as it was. */
  stop(id: string): Promise<void>;
};

export const DrawingsContext = createContext<Drawings | null>(null);

export function useDrawings(): Drawings {
  const drawings = useContext(DrawingsContext);
  if (!drawings) throw new Error("useDrawings needs a DrawingsProvider around it.");
  return drawings;
}
