import { tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import type { AskEvent } from "../../shared/protocol";
import { commitAt, history, notCommitted, type Changed } from "../storage/commits";
import { said } from "./follow";

const MOST_COMMITS = 30;
const MOST_FILES = 200;

/** Lets Claude read the git history of a project, which it can only do here, as it cannot run git. */
export function historyTools(root: string, emit: (event: AskEvent) => void) {
  const did = (text: string) => emit({ type: "progress", text });
  const list = tool(
    "read_commits",
    "Lists commits of this project, newest first, with who made them, when, and their messages.",
    {
      count: z.number().int().min(1).max(MOST_COMMITS).describe("How many"),
      file: z
        .string()
        .optional()
        .describe("Only those that touched this file or folder, from the repository root"),
    },
    async ({ count, file }) => {
      did("Looked at the latest commits");
      const found = await history(root, count, file).catch(() => null);
      if (!found) return said("This project has no git history to read.", true);
      const all = found.map(({ sha, at, by, message }) => `${sha.slice(0, 10)} ${at} by ${by}\n${message}`);
      return said(all.join("\n\n") || "There are no such commits.");
    },
  );
  const read = tool(
    "read_changes",
    "Shows the changed lines of one commit, or without one, of what is in the folder and not committed yet.",
    {
      commit: z.string().optional().describe("Its hash, from read_commits"),
      file: z
        .string()
        .optional()
        .describe(
          "Only this file or folder, from the repository root. For more of a change that was cut off",
        ),
    },
    async ({ commit, file }) => {
      did(commit ? `Looked at commit ${commit.slice(0, 7)}` : "Looked at what is not committed");
      if (commit) {
        const found = await commitAt(root, commit.toLowerCase(), file).catch(() => null);
        if (!found)
          return said("That commit is not here, or it is too old for the history on this computer.", true);
        return said(`${found.message}\n\n${shown(found)}`);
      }
      const found = await notCommitted(root, file);
      if (!found) return said("Git cannot tell what is not committed here.", true);
      const added = found.added.length ? `\n\nNew files:\n${named(found.added)}` : "";
      return said(found.files.length || added ? shown(found) + added : "Everything is committed.");
    },
  );
  return [list, read];
}

const named = (files: string[]) =>
  [
    ...files.slice(0, MOST_FILES),
    ...(files.length > MOST_FILES ? [`and ${files.length - MOST_FILES} more`] : []),
  ].join("\n");
const shown = ({ files, patch }: Changed) =>
  `Changed files:\n${named(files)}\n\nChanged lines, without private files:\n${patch || "none to show"}`;
