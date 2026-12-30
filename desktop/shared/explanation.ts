import { z } from "zod";
import { FlowSpec, type Flow } from "./board";

const words = z.string().max(56);
/** What Claude writes about a change. */
export const Explanation = z.object({
  differences: z
    .array(
      z.object({
        part: z.string().describe("The id of the part on the board"),
        before: words
          .optional()
          .describe("How it was, in at most 9 plain words. Leave out if there was nothing like it before"),
        now: words.describe("How it is now, in at most 9 plain words, put so that it compares with `before`"),
        isNew: z
          .boolean()
          .optional()
          .describe("True only if the whole part did not exist before this change. Then leave out `before`"),
        proof: z.object({
          file: z.string().describe("Path as the change shows it"),
          quote: z
            .string()
            .describe("One to three lines that show it, copied exactly from the change, without the + or -"),
        }),
      }),
    )
    .max(8)
    .describe("The most important first. Empty if nobody would notice a difference"),
});
/** How a part was before a change, and how it is since. */
export type Difference = z.infer<typeof Explanation>["differences"][number];

/** The same for a commit, where the difference may be one that can be watched. */
export const ChangeExplanation = Explanation.extend({
  watch: FlowSpec.shape.title
    .nullable()
    .describe(
      "What can be watched as it was and as it is, in 2 to 5 plain words that are true of both, such as 'New code is merged'. Null if nothing travels differently between the parts",
    ),
});
/** What a change made different on a board. */
export type Explained = {
  differences: Difference[];
  /** What can be watched as it was and as it is. */ watch?: string;
};

const steps = FlowSpec.shape.steps.min(2).max(6);
/** What Claude writes so that a change can be watched. */
export const FlowPairSpec = z.object({
  before: steps.describe("How it went before the change. Every proof is from the code as it was then"),
  now: steps.describe("How the same thing goes since. Every proof is from the code right after the change"),
});
export type FlowPairSpec = z.infer<typeof FlowPairSpec>;
/** The same thing happening before a change and since. */
export type FlowPair = { before: Flow; now: Flow };
export type Version = keyof FlowPair;
