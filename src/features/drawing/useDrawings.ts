import { createContext, useContext } from "react";
import type { BoardPlace, Place } from "../navigation/history";
import type { Drawing } from "./drawing";

export type Drawings = {
  all: Drawing[];
  /** The one in the popup. The others are in the title bar's menu. */
  shown: Drawing | null;
  /** Changes when a drawing starts, finishes or is put away. */
  revision: string;
  /** Goes to a board. If it was never drawn, draws it in the popup first. */
  open(place: BoardPlace): Promise<void>;
  /** Draws a board again, keeping the old one until the new one is finished. */
  redraw(place: BoardPlace): Promise<void>;
  /** Removes a project with everything drawn of it, then goes to `next`. */
  remove(projectId: string, next: Place): Promise<void>;
  show(id: string): void;
  /** Closes the popup. The drawing carries on, in the title bar's menu. */
  hide(): void;
  dismiss(id: string): void;
};

export const DrawingsContext = createContext<Drawings | null>(null);

export function useDrawings(): Drawings {
  const drawings = useContext(DrawingsContext);
  if (!drawings) throw new Error("useDrawings needs a DrawingsProvider around it.");
  return drawings;
}
