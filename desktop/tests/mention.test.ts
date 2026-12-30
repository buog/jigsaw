import { expect, it } from "vitest";
import { mentionAt, mentionsFor, mentionText, withMention } from "@/features/chat/mention";
import { board } from "./fixtures";

it("knows what is typed after an @, but not in an email address", () => {
  expect(mentionAt("look at @src/ma", 15)).toEqual({ from: 8, query: "src/ma" });
  expect(mentionAt("@", 1)).toEqual({ from: 0, query: "" });
  expect(mentionAt("me@shop.com", 11)).toBeNull();
  expect(mentionAt("@api does", 9)).toBeNull();
});
it("lists parts first, then files by name before files by folder", () => {
  const files = ["api/other.ts", "src/my-api.ts", "src/api.ts", "readme.md"];
  expect(mentionsFor("api", board.parts, files).map(mentionText)).toEqual([
    "api",
    "src/api.ts",
    "src/my-api.ts",
    "api/other.ts",
  ]);
});
it("puts the choice in place of what was typed", () => {
  expect(withMention("see @ma now", 4, 7, { file: "src/main.ts" })).toEqual({
    text: "see @src/main.ts now",
    caret: 17,
  });
});
