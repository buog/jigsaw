import { expect, it } from "vitest";
import { highlight, languageOf } from "@/features/code/highlight";
import { editorLink } from "../helper/storage/editor";

it("knows a language from the name of a file", () => {
  expect(languageOf("apps/backend/scopes.py")).toBe("python");
  expect(languageOf("src/App.test.tsx")).toBe("tsx");
  expect(languageOf("deploy/Dockerfile")).toBe("docker");
  expect(languageOf("LICENSE")).toBeNull();
  expect(languageOf("constructor")).toBeNull();
});

it("colours code without changing it", async () => {
  const text = 'def go(x):\n    """Doc."""\n\n    return x + 1';
  const lines = await highlight("a.py", text);
  expect(lines!.map((line) => line.map((t) => t.content).join("")).join("\n")).toBe(text);
  expect(new Set(lines!.flat().map((t) => t.htmlStyle?.color)).size).toBeGreaterThan(1);
  expect(await highlight("notes.unknown", text)).toBeNull();
});

it("links to a line in an editor, even with odd characters in the path", () => {
  expect(editorLink("cursor", "/Users/a b/x#1?.py", 12)).toBe("cursor://file/Users/a%20b/x%231%3F.py:12");
});
