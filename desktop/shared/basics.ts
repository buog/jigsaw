import type { Board, Part } from "./board";
import { kindOfStore, productsIn, type Fact } from "./databases";

type Named = Pick<Part, "kind" | "name">;
type WithBasics = { basics?: Fact[] };

export const isStore = ({ kind }: Pick<Part, "kind">) => kind === "store" || kind === "queue";

/** An AI agent. Older boards tell only by the name: "Coding agent" is one, "Briefs the agent" only works with one. */
export const isAgent = ({ kind, name }: Named) =>
  kind === "agent" ||
  (!["person", "external", "module"].includes(kind) &&
    /(?<!\b(?:the|an?|its) )\bagents?$/i.test(name.trim()));

/** What kind of thing to show a part as. */
export const kindOf = (part: Named) => (isAgent(part) ? "agent" : part.kind);

export const basic = ({ basics }: WithBasics, ...labels: string[]) =>
  basics?.find(({ label }) => labels.includes(label))?.value;

/** Facts that name a product. In a list they are a name and nothing more. */
export const NAMES = ["Type", "Framework", "Runs on", "Model", "Models"];

/** What is said about a name after it: "Bun, built into one program". Another name, as in "Pi, eve 2", is not. */
const ASIDE =
  /,\s+(?:built|bundled|compiled|packed|hosted|running|behind|inside|one|in|on|with|for|from|not|per|which|but|when|if|until|only)\b[^,]*/gi;
export const withoutAsides = (value: string) => value.replace(ASIDE, "").trim();

/** What the drawing says a store is. Older boards say it in `tech`. */
export const typeOf = (part: Part) => basic(part, "Type") ?? part.tech ?? "";

/** The basics of a part. What the code itself shows, such as the type of a database, comes first. */
export function basicsOf(part: Part, seen: Fact[] = []): Fact[] {
  const type = isStore(part) && !seen.length ? kindOfStore(typeOf(part)) : undefined;
  const first = type ? [{ label: "Type", value: type }] : seen;
  const rest = (part.basics ?? []).filter(({ label }) =>
    isStore(part) && label === "Type" ? false : !first.some((fact) => fact.label === label),
  );
  return [...first, ...rest];
}

/** More would push everything else out of sight. */
const MAX_BUILT_WITH = 7;

/** What people ask about first comes first: the agents, then where data is, the models, and the apps. */
const ASKED_FIRST: ((part: Part) => boolean)[] = [
  (part) => isAgent(part) || (part.kind !== "model" && !!basic(part, "Model")),
  isStore,
  ({ kind }) => kind === "model",
  ({ kind }) => kind === "app",
];
const rank = (part: Part) => {
  const place = ASKED_FIRST.findIndex((is) => is(part));
  return place < 0 ? ASKED_FIRST.length : place;
};

/** What a whole repository is built with, by part. What others run is not built here. */
export const builtWith = ({ parts }: Board): Fact[] =>
  parts
    .filter(({ kind }) => kind !== "person" && kind !== "external")
    .toSorted((a, b) => rank(a) - rank(b))
    .flatMap((part) => {
      const known = { basics: basicsOf(part) };
      const value = [basic(known, "Type", "Framework", "Runs on"), basic(known, "Model", "Models")]
        .flatMap((name) => (name ? productsIn(withoutAsides(name)) || [] : []))
        .join(", ");
      return value ? { label: part.name, value } : [];
    })
    .slice(0, MAX_BUILT_WITH);

/** The facts beside a board: those of the part it is the inside of, or else what the repository is built with. */
export function factsBeside(board: Board, around?: { board: Board; part: string }) {
  if (!around) return { title: "Built with", facts: builtWith(board) };
  const part = around.board.parts.find(({ id }) => id === around.part);
  return { title: "Basics", facts: part ? basicsOf(part) : [] };
}
