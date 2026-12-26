import { insideId, projectName, rootId } from "@shared/board-id";

/** A place in the app: the list of repositories (no id), a repository, or the inside of a part. */
export type Place = {
  id: string | null;
  /** One name per level, outermost first. */
  names: string[];
  /** What to show on arrival. Without it, the whole board. */
  target?: Target;
};
/** A place that shows a board. */
export type BoardPlace = Place & { id: string };
/** A part to select, or a group to look at. */
export type Target = { type: "part" | "group"; id: string };
export type History = {
  places: Place[];
  at: number;
  /** Which way the last move went, for the animation. */ direction: "in" | "out";
};

export const HOME: Place = { id: null, names: [] };

export const startHistory = (place: Place): History => ({ places: [place], at: 0, direction: "in" });
export const currentPlace = (h: History) => h.places[h.at];
const directionTo = (from: Place, to: Place) => (to.names.length < from.names.length ? "out" : "in");

/** The top board of the project that a board belongs to. */
export const projectPlace = (id: string): BoardPlace => ({ id: rootId(id), names: [projectName(id)] });
export const placeInside = (place: Place, part: { id: string; name: string }) => ({
  id: insideId(place.id!, part.id),
  names: [...place.names, part.name],
});

/** The same place, seen from fewer levels in. Level 1 is the repository. */
export const placeAtLevel = (place: Place, level: number, target?: Target): Place => ({
  id: place.id!.split("~").slice(0, level).join("~"),
  names: place.names.slice(0, level),
  target,
});

/** Going somewhere new forgets what was ahead, as in a browser. */
export function visit(h: History, place: Place): History {
  const here = currentPlace(h);
  if (place.id === here.id) return h;
  return {
    places: [...h.places.slice(0, h.at + 1), place],
    at: h.at + 1,
    direction: directionTo(here, place),
  };
}

/** Drops every place in a project that is gone, and goes to `next`. */
export function forget(h: History, projectId: string, next: Place): History {
  const left = h.places.slice(0, h.at + 1).filter(({ id }) => !id || rootId(id) !== projectId);
  if (left.at(-1)?.id === next.id) left.pop();
  return { places: [...left, next], at: left.length, direction: "in" };
}

export function travel(h: History, by: number): History {
  const place = h.places[h.at + by];
  return place ? { ...h, at: h.at + by, direction: directionTo(currentPlace(h), place) } : h;
}
