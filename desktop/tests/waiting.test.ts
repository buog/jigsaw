import { expect, it } from "vitest";
import { MAX_ATTACHED, TEXT } from "@shared/attached";
import { together } from "@/features/chat/waiting";

const files = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `${i}`, name: `${i}.txt`, type: TEXT, data: "a" }));

it("sends messages in a row as one, about what the last one is about", () => {
  const { next, rest } = together([
    { question: "Wait", part: "mail", board: "a", files: files(1) },
    { question: "Never mind", part: "jobs", board: "a" },
  ]);
  expect(next).toMatchObject({ question: "Wait\n\nNever mind", part: "jobs" });
  expect([next.files?.length, rest.length]).toEqual([1, 0]);
});
it("leaves what would be too many files for the next message", () => {
  const all = [MAX_ATTACHED, 1, 0].map((n) => ({ question: `${n}`, board: "a", files: files(n) }));
  const { next, rest } = together(all);
  expect([next.question, rest.map(({ question }) => question)]).toEqual([`${MAX_ATTACHED}`, ["1", "0"]]);
});
