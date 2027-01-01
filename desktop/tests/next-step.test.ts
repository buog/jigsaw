import { expect, it, vi } from "vitest";
import { nextTool } from "../helper/claude/next-tool";
import { brokenNext } from "../helper/drawing/rules";

const good = { question: "Should the old text be easier to read?", replies: ["Make it darker"] };

it("takes one short plain question with replies that fit on a button", () => {
  expect(brokenNext(good)).toEqual([]);
  expect(brokenNext({ ...good, question: "Tell me what you think." })[0]).toContain("must be a question");
  expect(brokenNext({ ...good, question: `${"word ".repeat(25)}?` })[0]).toContain("longer");
  expect(brokenNext({ ...good, replies: ["Make the old text a bit darker"] })[0]).toContain("button");
  expect(brokenNext({ ...good, replies: ["Do it", "Do it"] })[0]).toContain("something else");
  expect(brokenNext({ ...good, question: "Should Tabs.tsx and src/Tag.tsx change?" })[0]).toContain(
    "plain words",
  );
});
it("shows the question only once it is right", async () => {
  const emit = vi.fn();
  const { handler } = nextTool(emit);
  expect((await handler({ ...good, question: "Darker" }, {})).isError).toBe(true);
  expect(emit).not.toHaveBeenCalled();
  await handler(good, {});
  expect(emit).toHaveBeenCalledWith({ type: "next", next: good });
});
