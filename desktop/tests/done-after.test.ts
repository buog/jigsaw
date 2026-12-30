import { expect, it } from "vitest";
import type { Turn, Work } from "@shared/chat";
import { doneAfter } from "../src/features/chat/done-after";
import { commitNote } from "../src/features/chat/commit-note";

const work = (state: Work["state"], copy?: string, files = 1): Work => ({
  ...{ state, copy, files, title: "It starts twice", parts: [], differences: [] },
  place: { id: "a", names: [] },
});
const turn = (question: string, made?: string): Turn => ({ question, answer: "", made });

it("shows a change where it was made, not below every later answer", () => {
  const turns = [
    turn("Start twice"),
    turn("Make the change", "x"),
    turn("Go on", "x"),
    turn("Can you commit?"),
  ];
  const shown = (changes: Work[]) => turns.map((_, i) => doneAfter(turns, i, changes).length);
  expect(shown([work("kept", "x")])).toEqual([0, 0, 1, 0]);
  // From before changes had names.
  expect(shown([work("kept")])).toEqual([0, 1, 0, 0]);
  expect(shown([work("undone", "x", 0), work("making", "x"), work("stopped", "x")])).toEqual([0, 0, 0, 0]);
});

it("says what goes along with a commit", () => {
  const plan = { branch: "main", message: "", files: ["a.ts"], mixed: [], earlier: 0, skipsChecks: false };
  expect(commitNote(plan)).toBe("Goes on main. Your other changes are left out.");
  expect(commitNote({ ...plan, to: "origin/main", earlier: 2, skipsChecks: true })).toBe(
    "Goes on main. Your other changes are left out. Pushing sends it to origin/main with 2 earlier commits. The checks this project runs on a commit are skipped.",
  );
});
