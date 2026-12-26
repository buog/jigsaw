import { z } from "zod";

/** What Claude writes about a repository. Everything on screen is drawn from this. */
const Proof = z.object({
  file: z.string().describe("Path from the repository root"),
  quote: z.string().describe("One to three consecutive lines copied exactly from that file"),
});
const Tone = z.enum(["normal", "good", "bad"]);
const id = z.string().regex(/^[a-z][a-z0-9_]*$/);

/** One thing a part contains, such as a route or a table. */
export const Row = z.object({
  label: z.string().max(40),
  value: z.string().max(14).optional(),
  slots: z.number().int().min(1).max(16).optional().describe("Concurrency limit found in the code"),
  what: z.string().max(90).optional().describe("What it does, in at most 12 plain words"),
  proof: Proof.optional().describe("The code that shows what it does. Needed with `what`"),
});

export const KINDS = [
  "person",
  "app",
  "cli",
  "service",
  "worker",
  "store",
  "queue",
  "model",
  "external",
  "module",
] as const;

export const BoardSpec = z.object({
  name: z.string().describe("Product or repository name"),
  summary: z.string().describe("What this repository is for, in one plain sentence"),
  groups: z
    .array(
      z.object({
        id,
        label: z.string().max(28),
        note: z.string().max(28).optional(),
        about: z
          .string()
          .max(220)
          .describe(
            "What this place is and what it is responsible for, in one or two plain sentences, for someone who has never heard of it",
          ),
      }),
    )
    .describe("Two to five places where parts live, such as 'Your laptop' or 'Server'"),
  parts: z
    .array(
      z.object({
        id,
        group: z.string(),
        kind: z.enum(KINDS),
        name: z.string().max(21).describe("What it is, in plain words. Never a function, file or table name"),
        short: z
          .string()
          .max(52)
          .describe("Shown on the card: what it does, in at most 9 plain words, no code names"),
        tech: z.string().max(36).describe("Technology, port, or its name in the code"),
        what: z.string().describe("What it does and why it matters, in one or two short sentences"),
        about: z
          .string()
          .max(520)
          .describe(
            "The explanation someone reads after clicking it, in three to five plain sentences that add to `what` without repeating it: when it runs or is used, what it is given, what it produces and who uses that, and what would go wrong without it",
          ),
        why: z
          .string()
          .optional()
          .describe("Only if the code or docs give a surprising reason, in at most 14 words"),
        how: z
          .array(
            z.object({
              text: z
                .string()
                .max(170)
                .describe("One plain sentence: what is tried, checked, skipped or refused"),
              proof: Proof,
            }),
          )
          .max(8)
          .optional()
          .describe(
            "How it works, in order, including fallbacks, checks, retries, limits and what happens when it fails. Two or three lines for a simple part, up to eight for one that decides a lot. Leave out only when this repository has no code for it",
          ),
        leaf: z
          .boolean()
          .optional()
          .describe(
            "True when there is no inside worth drawing: a few lines, one query or a plain list, clearer as code. Parts with several steps or decisions are not leaves",
          ),
        rowsTitle: z
          .string()
          .max(20)
          .optional()
          .describe("What the rows are: Routes, Tables, Queues, Commands"),
        rows: z
          .array(Row)
          .max(12)
          .describe("Real contents: routes, table names, queues with their limits, commands, models"),
        proof: z.array(Proof).min(1).max(4),
      }),
    )
    .min(3)
    .max(18),
  wires: z
    .array(
      z.object({
        id,
        from: z.string(),
        to: z.string(),
        label: z.string().max(40).describe("What travels here"),
        proof: Proof,
      }),
    )
    .max(30),
  flows: z
    .array(
      z.object({
        id,
        title: z.string().max(34),
        steps: z
          .array(
            z.object({
              title: z.string().max(44),
              text: z.string().max(260).describe("One short sentence"),
              focus: z.array(z.string()).min(1).max(5).describe("Parts the camera should show"),
              moves: z
                .array(
                  z.object({
                    wire: z.string(),
                    back: z
                      .boolean()
                      .optional()
                      .describe("True when it travels from 'to' to 'from', such as a reply"),
                    label: z
                      .string()
                      .max(34)
                      .describe("What travels, in plain words. A real route is fine, a function name is not"),
                    tone: Tone.optional(),
                  }),
                )
                .max(6),
              lines: z
                .array(
                  z.object({
                    part: z.string(),
                    text: z.string().max(30),
                    after: z
                      .number()
                      .int()
                      .min(0)
                      .describe("Show once this many moves have finished; 0 is at the start"),
                    tone: Tone.optional(),
                  }),
                )
                .max(5)
                .describe("Short status lines that appear inside a part"),
              proof: Proof,
            }),
          )
          .min(2)
          .max(9),
      }),
    )
    .min(1)
    .max(4),
  questions: z.array(z.string().max(60)).max(4).describe("Good first questions about this repository"),
});
export type BoardSpec = z.infer<typeof BoardSpec>;

export type Tone = z.infer<typeof Tone>;
export type PartKind = (typeof KINDS)[number];

/** A quote that was found in the code, and where. */
export type Found = { file: string; quote: string; line: number };
type P = BoardSpec["parts"][number];
type W = BoardSpec["wires"][number];
type F = BoardSpec["flows"][number];
type S = F["steps"][number];
export type Row = Omit<z.infer<typeof Row>, "proof"> & { proof?: Found };
export type Part = Omit<P, "proof" | "rows" | "how" | "about"> & {
  /** Missing from boards drawn before parts were explained at length. */
  about?: string;
  proof: Found[];
  rows: Row[];
  how?: { text: string; proof: Found }[];
};
type G = BoardSpec["groups"][number];
export type Group = Omit<G, "about"> & {
  /** Missing from boards drawn before groups were explained. */
  about?: string;
};
export type Wire = Omit<W, "proof"> & { proof: Found };
export type Step = Omit<S, "proof"> & { proof: Found };
export type Flow = Omit<F, "steps"> & { steps: Step[] };
export type Board = Omit<BoardSpec, "groups" | "parts" | "wires" | "flows"> & {
  groups: Group[];
  parts: Part[];
  wires: Wire[];
  flows: Flow[];
  repo: string;
  sha: string;
  madeAt: string;
  dropped: number;
};

/** A board being drawn, or one that failed. */
export type Job = {
  state: "working" | "failed";
  stage: Stage;
  filesRead: number;
  error?: string;
  startedAt: number;
};
export type Stage = "downloading" | "reading" | "checking" | "fixing";
