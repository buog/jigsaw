import type { Shape } from "./arrangement";
import { z } from "zod";
import type { Change } from "./changes";
import type { Fact } from "./databases";
import type { CardLine, Column, TableLink } from "./tables";

/** What Claude writes about a repository. Everything on screen is drawn from this. */
const Proof = z.object({
  file: z.string().describe("Path from the repository root"),
  quote: z.string().describe("One to three consecutive lines copied exactly from that file"),
});
const Tone = z.enum(["normal", "good", "bad"]);
const id = z.string().regex(/^[a-z][a-z0-9_]*$/);

/** The most boxes a card has room for. */
export const MAX_BOXES = 10;
/** How full a part is after something happened, shown as little boxes on its card. */
const Fill = z.object({
  part: z.string(),
  what: z
    .string()
    .max(20)
    .describe(
      "What the boxes are, in one to three plain words: 'waiting jobs', 'running', 'tries'. The number is shown behind it. The same for this part in the whole flow",
    ),
  to: z
    .number()
    .int()
    .min(0)
    .max(MAX_BOXES)
    .describe("How many boxes are full from then on, until another step changes it. It starts at 0"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(MAX_BOXES)
    .optional()
    .describe("Only a limit that a quote shows, such as 5 tries or 2 at once. Shown as empty boxes"),
  after: z
    .number()
    .int()
    .min(0)
    .describe(
      "The move of this step that brings or takes them, counted from 1. 0 for how it is at the start",
    ),
  tone: Tone.optional(),
});

/** One thing a part contains, such as a route or a table. */
export const Row = z.object({
  label: z.string().max(40),
  value: z.string().max(14).optional(),
  slots: z.number().int().min(1).max(16).optional().describe("Concurrency limit found in the code"),
  what: z.string().max(90).optional().describe("What it does, in at most 12 plain words"),
  proof: Proof.optional().describe("The code that shows what it does. Needed with `what`"),
});

/** One line of the basics of a part, such as Framework: Next.js 16. */
const Basic = z.object({
  label: z.string().max(16).describe("One or two plain words: Framework, Model, Effort, Type, Runs on"),
  value: z
    .string()
    .max(44)
    .describe(
      "A name, number or few words, never a sentence: 'Claude Opus', 'medium'. What it is built with or runs on is only the name and version: 'Bun', not 'Bun, built into one program'",
    ),
  proof: Proof.describe("The line that sets it"),
});

export const KINDS = [
  "person",
  "app",
  "cli",
  "agent",
  "service",
  "worker",
  "store",
  "queue",
  "model",
  "external",
  "module",
] as const;

/** Offered in a new chat. Boards drawn earlier may have more. */
export const MAX_QUESTIONS = 2;

export const BoardSpec = z.object({
  name: z.string().describe("Product or repository name. For the inside of a part, the name of that part"),
  summary: z
    .string()
    .describe(
      "What someone does with it and what they get, told to a friend in one or two short sentences. Your own words, never a tagline",
    ),
  groups: z
    .array(
      z.object({
        id,
        label: z.string().max(28),
        what: z
          .string()
          .describe(
            "What this group is about: what its parts do together and why they belong together, in one or two short sentences, 25 words at most. Never a list of its parts",
          ),
      }),
    )
    .describe("Two to five places where parts live, such as 'Your laptop' or 'Server'"),
  parts: z
    .array(
      z.object({
        id,
        group: z.string(),
        kind: z
          .enum(KINDS)
          .describe(
            "What kind of thing it is. People read this beside its icon. app: has a screen people open. cli: used from a terminal. agent: an AI that decides by itself what to do next, whatever sets it off. service: something outside its program, such as another program or machine, contacts it directly and waits for the answer. worker: does work in the background, and is no AI. store: keeps data. queue: holds work that waits. model: an AI model. external: a product someone else makes and runs. module: code that only its own program uses, even if it is important. An agent that others make and people work in is external",
          ),
        name: z.string().max(21).describe("What it is, in plain words. Never a function, file or table name"),
        short: z
          .string()
          .max(52)
          .describe("Shown on the card: what it does, in at most 9 plain words, no code names"),
        basics: z
          .array(Basic)
          .max(5)
          .optional()
          .describe(
            "What someone who knows this kind of thing asks about first, most important first. For an AI agent its Framework, Model and Effort; for a store its Type. Leave out for plain code",
          ),
        what: z
          .string()
          .describe("What it does and why it matters, in one or two short sentences, 25 words at most"),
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
          .max(40)
          .describe(
            "Real contents, at most 12: routes, queues with their limits, commands, models. For a database, its tables or views by their exact names in the code",
          ),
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
              text: z.string().max(260).describe("One short sentence, 22 words at most"),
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
                    count: z
                      .number()
                      .int()
                      .min(1)
                      .max(5)
                      .optional()
                      .describe("Set to 2 to 5 when several travel one after another, such as a batch"),
                    together: z
                      .boolean()
                      .optional()
                      .describe("True when it starts at the same time as the move before it"),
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
              fills: z
                .array(Fill)
                .max(4)
                .optional()
                .describe(
                  "Parts where several things wait, run at once or run out. Only if how much is there explains something",
                ),
              proof: Proof,
            }),
          )
          .min(2)
          .max(9),
      }),
    )
    .min(1)
    .max(4),
  questions: z
    .array(z.string().max(60))
    .max(MAX_QUESTIONS)
    .describe("The best first questions about this repository, the best one first"),
});
export type BoardSpec = z.infer<typeof BoardSpec>;
/** One flow, for when Claude makes one to go with an answer. */
export const FlowSpec = BoardSpec.shape.flows.element;
export type FlowSpec = z.infer<typeof FlowSpec>;

export type Tone = z.infer<typeof Tone>;
export type PartKind = (typeof KINDS)[number];

/** A quote that was found in the code, and where. */
export type Found = { file: string; quote: string; line: number };
type G = BoardSpec["groups"][number];
type P = BoardSpec["parts"][number];
type W = BoardSpec["wires"][number];
type F = BoardSpec["flows"][number];
type S = F["steps"][number];
/** `what` is missing on table maps, and on boards drawn when groups were only labels. */
export type Group = Omit<G, "what"> & { what?: string };
export type Row = Omit<z.infer<typeof Row>, "proof"> & { proof?: Found };
export type Part = Omit<P, "proof" | "rows" | "how" | "about" | "basics"> & {
  basics?: (Fact & { proof: Found })[];
  /** Only on boards drawn before `basics`: a product, a port or a name in the code. */
  tech?: string;
  /** Only on boards drawn when parts were still explained at length. */
  about?: string;
  proof: Found[];
  rows: Row[];
  how?: { text: string; proof: Found }[];
  /** On a table map only: what the card of a table lists, and all its columns and links. */
  lines?: CardLine[];
  columns?: Column[];
  links?: TableLink[];
};
export type Wire = Omit<W, "proof"> & { proof: Found };
export type Step = Omit<S, "proof"> & { proof: Found };
export type Flow = Omit<F, "steps"> & { steps: Step[] };
export type Board = Omit<BoardSpec, "groups" | "parts" | "wires" | "flows"> & {
  groups: Group[];
  parts: Part[];
  wires: Wire[];
  flows: Flow[];
  /** On a table map only: what kind of database it is, and how much of it this shows. */
  facts?: Fact[];
  repo: string;
  sha: string;
  madeAt: string;
  dropped: number;
  /** What the board was like when its parts got their places. Without it, they get them from the board as it is. */
  arrangedAs?: Shape;
  /** What was merged last on GitHub, newest first, and the parts it touched. */
  changes?: Change[];
  /**
   * Set on a map of database tables: the main ones with their columns, or all of them by name. Those are read from
   * SQL, not drawn by Claude, and have no flows.
   */
  map?: "main" | "all";
  /** How many tables there are, on a map that leaves some out. */
  total?: number;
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
