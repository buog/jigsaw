import { expect, it } from "vitest";
import { findQuote, parseDiff } from "@shared/diff";
import { filesOf } from "@/features/news/files-of";
import { board } from "./fixtures";

const patch = `diff --git a/src/a b.ts b/src/a b.ts
index 1..2 100644
--- a/src/a b.ts\t
+++ b/src/a b.ts\t
@@ -10,4 +10,5 @@ function go() {
 one();
--- a comment in SQL
-  every(5);
+  // Slower
+  every(60);
+++ counter;
 two();
@@ -40 +41 @@
-old();
+new();
\\ No newline at end of file
diff --git a/src/gone.ts b/src/gone.ts
deleted file mode 100644
--- a/src/gone.ts
+++ /dev/null
@@ -1 +0,0 @@
-bye();
diff --git a/logo.png b/logo.png
Binary files a/logo.png and b/logo.png differ
(cut off here)`;

it("reads what git prints, even code that looks like a header", () => {
  const [a, gone, ...rest] = parseDiff(patch);
  expect(rest).toEqual([]);
  expect(a).toMatchObject({ file: "src/a b.ts", state: "changed", added: 4, removed: 3 });
  expect(a.lines.map((l) => l.kind[0]).join("")).toBe("srraaasgra");
  expect(a.lines[1]).toEqual({ kind: "removed", text: "-- a comment in SQL", line: 11 });
  expect(a.lines.at(-1)).toEqual({ kind: "added", text: "new();", line: 41 });
  expect(gone).toMatchObject({ file: "src/gone.ts", state: "removed", removed: 1 });
});
it("finds a quote only where something changed", () => {
  const [a] = parseDiff(patch);
  const at = findQuote(a, "// Slower\nevery(60);")!;
  expect(at).toEqual({ from: 3, to: 4 });
  expect(findQuote(a, "one();")).toBeNull();
  expect(findQuote(a, "}")).toBeNull();
});
it("puts the files of a part in order, the one with the proof first", () => {
  const files = parseDiff(patch);
  const proof = [{ file: "src/a b.ts", quote: "one();", line: 1 }];
  const part = { ...board.parts[1], proof };
  expect(filesOf(part, files).map((f) => f.file)).toEqual(["src/a b.ts"]);
  expect(filesOf(part, files, "src/gone.ts").map((f) => f.file)).toEqual(["src/gone.ts", "src/a b.ts"]);
});
