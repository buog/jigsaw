import { expect, it } from "vitest";
import { basicsOf, builtWith, factsBeside, kindOf } from "@shared/basics";
import type { Part } from "@shared/board";
import { board } from "./fixtures";

const [, web, api, , mail, db] = board.parts;
const set = (part: Part, basics: Record<string, string>, more: Partial<Part> = {}): Part => ({
  ...part,
  ...more,
  basics: Object.entries(basics).map(([label, value]) => ({ label, value, proof: part.proof[0] })),
});
const plain = (part: Part, seen?: { label: string; value: string }[]) =>
  basicsOf(part, seen).map(({ label, value }) => `${label}: ${value}`);

it("puts what the code shows of a database before what the drawing says", () => {
  const store = set(db, { Type: "Postgres 17", "Hosted on": "Supabase", Tables: "many" });
  expect(plain(store)).toEqual(["Type: Postgres 17", "Hosted on: Supabase", "Tables: many"]);
  const seen = [
    { label: "Type", value: "Postgres 17" },
    { label: "Tables", value: "35 of 99" },
  ];
  expect(plain(store, seen)).toEqual(["Type: Postgres 17", "Tables: 35 of 99", "Hosted on: Supabase"]);
});
it("shows nothing for a part of an older board whose note is about code", () => {
  expect(plain({ ...api, tech: "src/api/server.ts" })).toEqual([]);
  expect(plain({ ...db, basics: undefined, tech: "PostgreSQL 17" })).toEqual(["Type: PostgreSQL 17"]);
});
it("lists what a repository is built with, agents first, without what others run", () => {
  const many = Array.from({ length: 9 }, (_, i) => set(api, { Framework: "Hono" }, { name: `Job ${i}` }));
  const parts = [
    set(web, { Framework: "Next.js 16", "Sign-in": "Slack" }, { kind: "app" }),
    set(mail, { "Used through": "Its API", Framework: "Resend" }, { kind: "external" }),
    ...many,
    db,
    set(api, { Framework: "Pi", Model: "Claude Opus", Effort: "medium" }, { name: "Writer" }),
    set(api, { Runs: "every minute" }, { name: "Timer" }),
  ];
  const list = builtWith({ ...board, parts });
  expect(list).toHaveLength(7);
  expect(list.slice(0, 4)).toEqual([
    { label: "Writer", value: "Pi, Claude Opus" },
    { label: "db", value: "Postgres" },
    { label: "web", value: "Next.js 16" },
    { label: "Job 0", value: "Hono" },
  ]);
});
it("lists only names in what a repository is built with", () => {
  const values = (basics: Record<string, string>) =>
    builtWith({ ...board, parts: [set(api, basics)] }).map(({ value }) => value);
  expect(values({ "Runs on": "Bun, built into one program" })).toEqual(["Bun"]);
  expect(values({ "Runs on": "Docker, or Kubernetes" })).toEqual(["Docker, or Kubernetes"]);
});
it("leaves out plain files, which are nothing a repository is built with", () => {
  const listed = (Type: string) =>
    builtWith({ ...board, parts: [set(db, { Type })] }).map(({ value }) => value);
  for (const type of [
    "JSON files",
    "Git clones, your own folders",
    "In-memory Map",
    "Files on the job's machine",
  ])
    expect(listed(type)).toEqual([]);
  expect(listed("Folder on disk, or an S3 bucket")).toEqual(["S3 bucket"]);
  expect(listed("SQLite file")).toEqual(["SQLite file"]);
  expect(listed("Postgres 17")).toEqual(["Postgres 17"]);
  expect(plain(set(db, { Type: "JSON files" }))).toEqual(["Type: JSON files"]);
});
it("shows the basics of a part inside it too", () => {
  const agent = set(api, { Framework: "eve", Effort: "medium" });
  const around = { board: { ...board, parts: [web, agent] }, part: agent.id };
  const inside = factsBeside(board, around);
  expect(inside.title).toBe("Basics");
  expect(inside.facts.map(({ value }) => value)).toEqual(["eve", "medium"]);
  expect(factsBeside(board).title).toBe("Built with");
});
it("shows an agent on an older board as one", () => {
  expect(kindOf({ kind: "service", name: "Main agent" })).toBe("agent");
  expect(kindOf({ kind: "agent", name: "Orchestrator" })).toBe("agent");
  expect(kindOf({ kind: "module", name: "Briefs the agent" })).toBe("module");
  expect(kindOf({ kind: "person", name: "Support agent" })).toBe("person");
});
