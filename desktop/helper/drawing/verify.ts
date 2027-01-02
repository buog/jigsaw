import type {
  Board,
  BoardSpec,
  Flow,
  FlowSpec,
  Found,
  Group,
  Part,
  Row,
  Step,
  Wire,
} from "../../shared/board";
import { readInside } from "../storage/repository";

type Quote = { file: string; quote: string };
type Report = (where: string, problem: string) => void;

const MIN_QUOTE_CHARS = 6;

/** Keeps what the code backs up. `problems` says what was wrong with the rest. */
export async function verify<Spec extends Omit<BoardSpec, "groups"> & { groups: Group[] }>(
  root: string,
  spec: Spec,
) {
  const problems: string[] = [];
  const report: Report = (where, problem) => void problems.push(`${where}: ${problem}`);
  const quotes = new QuoteFinder(root);

  const parts = await verifyParts(spec, quotes, report);
  const wires = await verifyWires(spec, parts, quotes, report);
  const flows = await verifyFlows(spec, parts, wires, quotes, report);
  const usedGroups = new Set(parts.map((p) => p.group));
  const groups = spec.groups.filter((g) => usedGroups.has(g.id));
  return { board: { ...spec, groups, parts, wires, flows }, problems };
}

async function verifyParts(
  spec: Pick<BoardSpec, "parts"> & { groups: Group[] },
  quotes: QuoteFinder,
  report: Report,
) {
  const groups = new Set(spec.groups.map((g) => g.id));
  const parts = new Map<string, Part>();
  for (const part of spec.parts) {
    const where = `part ${part.id}`;
    if (parts.has(part.id)) report(where, "id used twice");
    else if (!groups.has(part.group)) report(where, `unknown group ${part.group}`);
    else {
      const proof = (await Promise.all(part.proof.map((q) => quotes.find(q, where, report)))).filter(
        (f) => f !== null,
      );
      const rows = await verifyRows(part.rows, where, quotes, report);
      const how = await verifyHow(part.how ?? [], where, quotes, report);
      const basics = await keepProven(
        part.basics ?? [],
        ({ label }) => `${where} "${label}"`,
        quotes,
        report,
      );
      if (proof.length) parts.set(part.id, { ...part, rows, how, basics, proof });
    }
  }
  return [...parts.values()];
}

/** Each line of an explanation needs its own proof. */
const verifyHow = (
  how: NonNullable<BoardSpec["parts"][number]["how"]>,
  where: string,
  quotes: QuoteFinder,
  report: Report,
) => keepProven(how, (_, i) => `${where} how ${i + 1}`, quotes, report);

async function keepProven<T extends { proof: Quote }>(
  claims: T[],
  nameOf: (claim: T, index: number) => string,
  quotes: QuoteFinder,
  report: Report,
) {
  const found = await Promise.all(
    claims.map(async (claim, i) => {
      const proof = await quotes.find(claim.proof, nameOf(claim, i), report);
      return proof && { ...claim, proof };
    }),
  );
  return found.filter((claim) => claim !== null);
}

/** A row keeps its explanation only if the code backs it up. */
function verifyRows(
  rows: BoardSpec["parts"][number]["rows"],
  where: string,
  quotes: QuoteFinder,
  report: Report,
): Promise<Row[]> {
  return Promise.all(
    rows.map(async ({ what, proof, ...row }) => {
      if (!what) return row;
      const rowName = `${where} row "${row.label}"`;
      if (!proof) return (report(rowName, "its explanation has no proof"), row);
      const found = await quotes.find(proof, rowName, report);
      return found ? { ...row, what, proof: found } : row;
    }),
  );
}

async function verifyWires(
  spec: Pick<BoardSpec, "wires">,
  parts: Part[],
  quotes: QuoteFinder,
  report: Report,
) {
  const known = new Set(parts.map((p) => p.id));
  const wires = new Map<string, Wire>();
  for (const wire of spec.wires) {
    const where = `wire ${wire.id}`;
    if (wires.has(wire.id)) report(where, "id used twice");
    else if (!known.has(wire.from) || !known.has(wire.to))
      report(where, `connects a part that is missing or unproven (${wire.from} to ${wire.to})`);
    else if (wire.from === wire.to) report(where, "connects a part to itself");
    else {
      const proof = await quotes.find(wire.proof, where, report);
      if (proof) wires.set(wire.id, { ...wire, proof });
    }
  }
  return [...wires.values()];
}

async function verifyFlows(
  spec: Pick<BoardSpec, "flows">,
  parts: Part[],
  wires: Wire[],
  quotes: QuoteFinder,
  report: Report,
) {
  const known = new Set(parts.map((p) => p.id));
  const wireById = new Map(wires.map((w) => [w.id, w]));
  const flows: Flow[] = [];
  for (const flow of spec.flows) {
    const steps: Step[] = [];
    for (const [i, step] of flow.steps.entries()) {
      const where = `flow ${flow.id} step ${i + 1}`;
      const proof = await quotes.find(step.proof, where, report);
      if (!proof) continue;
      const isKnownPart = (id: string) => known.has(id) || (report(where, `unknown part ${id}`), false);
      const isKnownWire = (id: string) => wireById.has(id) || (report(where, `unknown wire ${id}`), false);
      const moves = step.moves.filter((m) => isKnownWire(m.wire));
      const lines = step.lines.filter((l) => isKnownPart(l.part));
      const fills = step.fills?.filter((f) => isKnownPart(f.part));
      const ends = moves.flatMap((m) => [wireById.get(m.wire)!.from, wireById.get(m.wire)!.to]);
      // What was in there from the start needs no attention.
      const filled = fills?.flatMap(({ part, after }) => (after ? part : [])) ?? [];
      const focus = [
        ...new Set([...step.focus.filter(isKnownPart), ...ends, ...lines.map((l) => l.part), ...filled]),
      ];
      if (focus.length) steps.push({ ...step, moves, lines, ...(fills && { fills }), focus, proof });
    }
    if (steps.length > 1) flows.push({ ...flow, steps });
    else report(`flow ${flow.id}`, "fewer than two steps are backed by code");
  }
  return flows;
}

/** Checks one flow against a board that is already drawn. `read` gets files from elsewhere than the folder. */
export async function verifyFlow(root: string, board: Board, flow: FlowSpec, read?: ReadFile) {
  const problems: string[] = [];
  const report: Report = (where, problem) => void problems.push(`${where}: ${problem}`);
  const { parts, wires } = board;
  const [found] = await verifyFlows({ flows: [flow] }, parts, wires, new QuoteFinder(root, read), report);
  return { flow: found as Flow | undefined, problems };
}

const squash = (text: string) => text.replace(/\s+/g, " ").trim();

type ReadFile = (file: string) => Promise<string | null>;

/** Looks quotes up in the repository. Spacing may differ; the words may not. */
export class QuoteFinder {
  private readonly files = new Map<string, Promise<string[] | null>>();
  constructor(
    root: string,
    private readonly read: ReadFile = (file) => readInside(root, file),
  ) {}

  async find({ file: path, quote }: Quote, where: string, report: Report): Promise<Found | null> {
    const file = path.replaceAll("\\", "/").replace(/^\.?\//, "");
    const lines = await this.linesOf(file);
    const wanted = quote.split("\n").map(squash).filter(Boolean);
    if (!lines) report(where, `${file} does not exist`);
    else if (squash(quote).length < MIN_QUOTE_CHARS)
      report(where, `the quote from ${file} is too short to prove anything`);
    else {
      const at = lines.findIndex((_, i) => matchesAt(lines, i, wanted));
      if (at >= 0) return { file, quote, line: at + 1 };
      report(where, `the quote was not found in ${file}`);
    }
    return null;
  }

  private linesOf(file: string) {
    const known = this.files.get(file);
    if (known) return known;
    const lines = this.read(file).then((text) => text?.split("\n").map(squash) ?? null);
    this.files.set(file, lines);
    return lines;
  }
}

/** Whether the wanted lines appear one after another from `start`, ignoring blank lines. */
function matchesAt(lines: string[], start: number, wanted: string[]) {
  if (!lines[start].includes(wanted[0])) return false;
  let at = start;
  return wanted.slice(1).every((want) => {
    do at++;
    while (at < lines.length && !lines[at]);
    return at < lines.length && lines[at].includes(want);
  });
}
