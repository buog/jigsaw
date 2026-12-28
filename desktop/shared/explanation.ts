import { z } from "zod";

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
