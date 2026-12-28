/** Files as a commit changed them, read from what `git diff` prints. */
export type DiffLine = {
  kind: "added" | "removed" | "same" | "gap";
  text: string;
  /** Where it is in the file now, or was if it is gone. */
  line: number;
};
export type FileDiff = {
  file: string;
  /** Whether the commit made the file, or deleted it. */
  state: "added" | "removed" | "changed";
  added: number;
  removed: number;
  lines: DiffLine[];
};

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
const KINDS = { "+": "added", "-": "removed", " ": "same" } as const;

export function parseDiff(patch: string): FileDiff[] {
  const files: FileDiff[] = [];
  /** Lines still to come in this hunk. Counted, because code can look like the header of a file. */
  let [oldLeft, newLeft, oldLine, newLine] = [0, 0, 0, 0];
  for (const row of patch.split("\n")) {
    const now = files.at(-1);
    if (now && (oldLeft > 0 || newLeft > 0)) {
      const kind = KINDS[row[0] as keyof typeof KINDS];
      // Such as "\ No newline at end of file".
      if (!kind) continue;
      now.lines.push({ kind, text: row.slice(1), line: kind === "removed" ? oldLine : newLine });
      if (kind !== "same") now[kind]++;
      if (kind !== "added") [oldLeft, oldLine] = [oldLeft - 1, oldLine + 1];
      if (kind !== "removed") [newLeft, newLine] = [newLeft - 1, newLine + 1];
      continue;
    }
    const hunk = HUNK.exec(row);
    if (row.startsWith("diff --git "))
      files.push({ file: "", state: "changed", added: 0, removed: 0, lines: [] });
    else if (!now) continue;
    else if (row.startsWith("--- ")) nameFrom(now, row.slice(4), "added");
    else if (row.startsWith("+++ ")) nameFrom(now, row.slice(4), "removed");
    else if (hunk) {
      [oldLine, oldLeft, newLine, newLeft] = [hunk[1], hunk[2] ?? 1, hunk[3], hunk[4] ?? 1].map(Number);
      if (now.lines.length) now.lines.push({ kind: "gap", text: "", line: newLine });
    }
  }
  return files.filter(({ file, lines }) => file && lines.length);
}

/** A side without a file says whether the commit made or deleted it. */
function nameFrom(diff: FileDiff, name: string, ifNone: "added" | "removed") {
  if (name === "/dev/null") diff.state = ifNone;
  else diff.file = name.replace(/\t$/, "").replace(/^"|"$/g, "").slice(2);
}

const MIN_QUOTE_CHARS = 6;

/** The lines of a diff that a quote is about, or null if none of them changed. */
export function findQuote({ lines }: FileDiff, quote: string): { from: number; to: number } | null {
  const wanted = quote
    .split("\n")
    .map((text) => text.trim())
    .filter(Boolean);
  if (wanted.join("").length < MIN_QUOTE_CHARS) return null;
  for (const side of ["added", "removed"] as const) {
    const shown = lines.flatMap(({ kind, text }, at) =>
      (kind === side || kind === "same") && text.trim()
        ? { text: text.trim(), at, changed: kind === side }
        : [],
    );
    for (let i = 0; i + wanted.length <= shown.length; i++) {
      const found = shown.slice(i, i + wanted.length);
      if (found.some((l) => l.changed) && found.every((l, n) => l.text.includes(wanted[n])))
        return { from: found[0].at, to: found[found.length - 1].at };
    }
  }
  return null;
}
