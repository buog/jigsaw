import { z } from "zod";
import { KINDS, type Board } from "./board";
import { isBoard } from "./saved-board";

/**
 * What goes along when a board is shared as a picture. Only what is listed here does, so nothing that is added to
 * boards later can slip through. Code, file names, commits and where the project is are left out on purpose.
 */
const id = z.string().regex(/^[a-z][a-z0-9_]*$/);
const Tone = z.enum(["normal", "good", "bad"]).optional();
const Fact = z.object({ label: z.string(), value: z.string() });
const Step = z.object({
  title: z.string(),
  text: z.string(),
  focus: z.array(id),
  moves: z.array(
    z.object({
      wire: id,
      back: z.boolean().optional(),
      label: z.string(),
      tone: Tone,
      count: z.number().int().min(1).max(5).optional(),
      together: z.boolean().optional(),
    }),
  ),
  lines: z.array(z.object({ part: id, text: z.string(), after: z.number(), tone: Tone })),
  fills: z
    .array(
      z.object({
        part: id,
        what: z.string(),
        to: z.number().int().min(0).max(10),
        limit: z.number().int().min(1).max(10).optional(),
        after: z.number(),
        tone: Tone,
      }),
    )
    .optional(),
});
const Shape = z.object({
  groups: z.array(z.object({ id })),
  parts: z.array(z.object({ id, group: id })),
  wires: z.array(z.object({ id, from: id, to: id })),
  flows: z.array(
    z.object({
      steps: z.array(z.object({ moves: z.array(z.object({ wire: id, back: z.boolean().optional() })) })),
    }),
  ),
});
const Shareable = z.object({
  madeAt: z.string(),
  name: z.string(),
  summary: z.string(),
  groups: z.array(z.object({ id, label: z.string(), what: z.string().optional() })),
  parts: z
    .array(
      z.object({
        id,
        group: id,
        kind: z.enum(KINDS),
        name: z.string(),
        short: z.string().optional(),
        tech: z.string().optional(),
        what: z.string(),
        basics: z.array(Fact).optional(),
        how: z.array(z.object({ text: z.string() })).optional(),
        leaf: z.boolean().optional(),
        rowsTitle: z.string().optional(),
        rows: z.array(
          z.object({
            label: z.string(),
            value: z.string().optional(),
            slots: z.number().optional(),
            what: z.string().optional(),
          }),
        ),
      }),
    )
    .min(1)
    .max(200),
  wires: z.array(z.object({ id, from: id, to: id, label: z.string() })).max(1000),
  flows: z.array(z.object({ id, title: z.string(), steps: z.array(Step).min(1) })),
  arrangedAs: Shape.optional(),
});
type Shareable = z.infer<typeof Shareable>;

/** A board and the drawn boards inside it. `inside` is the way there, such as "api~orders". The first is "". */
const Shared = z.object({
  version: z.literal(1),
  boards: z
    .array(
      z.object({ inside: z.string().regex(/^([a-z][a-z0-9_]*(~[a-z][a-z0-9_]*)*)?$/), board: Shareable }),
    )
    .min(1)
    .max(500),
});
export type Shared = z.infer<typeof Shared>;

/** Leaves out everything that is not listed above. */
export const toShare = (boards: { inside: string; board: Board }[]): Shared =>
  Shared.parse({ version: 1, boards });

const NO_CODE = { file: "", quote: "", line: 0 };

/** A whole board again, without the code that proves it. */
const asBoard = ({ name, ...board }: Shareable): Board => ({
  ...board,
  name,
  repo: name,
  sha: "",
  dropped: 0,
  questions: [],
  parts: board.parts.map(({ basics, how, ...part }) => ({
    ...part,
    short: part.short ?? part.tech ?? "",
    basics: basics?.map((fact) => ({ ...fact, proof: NO_CODE })),
    how: how?.map((rule) => ({ ...rule, proof: NO_CODE })),
    proof: [],
  })),
  wires: board.wires.map((wire) => ({ ...wire, proof: NO_CODE })),
  flows: board.flows.map((flow) => ({
    ...flow,
    steps: flow.steps.map((step) => ({ ...step, proof: NO_CODE })),
  })),
});

/** The boards in a picture someone sent, or null if they do not fit together. Anyone can have made it. */
export function fromShared(sent: unknown): { inside: string; board: Board }[] | null {
  const { data } = Shared.safeParse(sent);
  if (!data) return null;
  const boards = data.boards.map(({ inside, board }) => ({ inside, board: asBoard(board) }));
  const byPlace = new Map(boards.map(({ inside, board }) => [inside, board]));
  const hasPlace = (inside: string) => {
    if (!inside) return true;
    const cut = inside.lastIndexOf("~");
    const outer = byPlace.get(inside.slice(0, Math.max(cut, 0)));
    return !!outer?.parts.some((part) => part.id === inside.slice(cut + 1));
  };
  const fits = byPlace.has("") && byPlace.size === boards.length;
  return fits && boards.every(({ inside, board }) => hasPlace(inside) && isBoard(board)) ? boards : null;
}
