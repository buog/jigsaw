import { z } from "zod";
import { KINDS, type Board } from "./board";

/**
 * What the app needs of a saved board to show it. Lengths and amounts do not matter here, and boards drawn by older
 * versions lack what came later, so this asks for much less than `BoardSpec`.
 */
const Found = z.object({ file: z.string(), quote: z.string(), line: z.number() });
const SavedBoard = z.object({
  repo: z.string(),
  sha: z.string(),
  madeAt: z.string(),
  name: z.string(),
  summary: z.string(),
  questions: z.array(z.string()),
  map: z.enum(["main", "all"]).optional(),
  groups: z.array(z.object({ id: z.string(), label: z.string() })),
  parts: z.array(
    z.object({
      id: z.string(),
      group: z.string(),
      kind: z.enum(KINDS),
      name: z.string(),
      // Missing on the oldest boards.
      short: z.string().optional(),
      what: z.string(),
      rows: z.array(z.object({ label: z.string(), proof: Found.optional() })),
      basics: z.array(z.object({ label: z.string(), value: z.string() })).optional(),
      how: z.array(z.object({ text: z.string(), proof: Found })).optional(),
      proof: z.array(Found),
    }),
  ),
  wires: z.array(
    z.object({ id: z.string(), from: z.string(), to: z.string(), label: z.string(), proof: Found }),
  ),
  flows: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      steps: z.array(
        z.object({
          title: z.string(),
          text: z.string(),
          focus: z.array(z.string()),
          moves: z.array(z.object({ wire: z.string(), label: z.string() })),
          lines: z.array(z.object({ part: z.string(), text: z.string(), after: z.number() })),
          fills: z.array(z.object({ part: z.string(), to: z.number(), after: z.number() })).optional(),
          proof: Found,
        }),
      ),
    }),
  ),
});

/** Whether this is a whole board, and not one that was damaged on disk. */
export function isBoard(saved: unknown): saved is Board {
  const { data } = SavedBoard.safeParse(saved);
  return !!data && fitsTogether(data);
}

/** Whether everything that is pointed at is there. A wire to a part that is missing has no place to go. */
function fitsTogether({ map, groups, parts, wires, flows }: z.infer<typeof SavedBoard>) {
  const groupIds = new Set(groups.map(({ id }) => id));
  const partIds = new Set(parts.map(({ id }) => id));
  const wireIds = new Set(wires.map(({ id }) => id));
  const steps = flows.flatMap((flow) => flow.steps);
  return (
    // The tables on a map need no group.
    (!!map || parts.every(({ group }) => groupIds.has(group))) &&
    wires.every(({ from, to }) => partIds.has(from) && partIds.has(to)) &&
    steps.every(
      ({ focus, moves, lines, fills = [] }) =>
        focus.every((part) => partIds.has(part)) &&
        moves.every(({ wire }) => wireIds.has(wire)) &&
        [...lines, ...fills].every(({ part }) => partIds.has(part)),
    )
  );
}
