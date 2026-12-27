import { describe, expect, it } from "vitest";
import { layoutBoard } from "@/features/board/layout";
import { tablesIn } from "../helper/storage/sql-tables";
import { mapTables } from "../helper/storage/table-map";
import { board as outer } from "./fixtures";

const tables = tablesIn([
  `create table public.people (id int primary key);
   create table public.runs (note text, id int primary key, owner int references public.people(id),
     parent int references public.runs(id));
   create table public.steps (id int primary key, run int references public.runs(id));
   create table public.logs (id int);`,
]);
const about = {
  outer,
  name: "Database",
  what: "Keeps every run.",
  type: "Postgres",
  folder: "db/migrations",
  uses: new Map([["public.runs", "Every run"]]),
  rows: ["runs"],
  whole: false,
  proofOf: () => [],
};
const { board, used, all } = mapTables(tables, about);

it("shows the tables that matter and what they point at, and leaves out the rest", () => {
  expect(board).toMatchObject({ map: "main", name: "Database for Shop", groups: [], flows: [] });
  expect(board.summary).toBe("Keeps every run.");
  expect(board.facts).toEqual([
    { label: "Type", value: "Postgres" },
    { label: "Tables", value: "2 of 4" },
    { label: "Defined in", value: "db/migrations" },
  ]);
  expect(board.parts.map((p) => p.name)).toEqual(["people", "runs"]);
  expect(used).toMatchObject({
    facts: board.facts,
    rows: ["runs"],
    tables: [{ id: "runs", name: "runs", columns: 4 }],
  });
  expect(all).toBeUndefined();
});
it("keeps a name that already says what it holds", () => {
  expect(mapTables(tables, { ...about, name: "Work records" }).board.name).toBe("Work records");
});
it("lists the key and links of a table first on its card, and every column in order beside it", () => {
  const runs = board.parts.find((p) => p.id === "runs")!;
  expect(runs.what).toBe("Every run");
  expect(runs.lines?.map((line) => line.text)).toEqual(["id", "owner", "parent", "note"]);
  expect(runs.columns?.map((column) => column.name)).toEqual(["note", "id", "owner", "parent"]);
  expect(runs.links).toContainEqual({ column: "owner", id: "people", name: "people", outgoing: true });
});
it("draws one line between linked tables, and none from a table to itself", () => {
  expect(board.wires).toMatchObject([{ from: "runs", to: "people", label: "owner" }]);
});
it("lays cards of any height out without overlap", () => {
  const { parts, wires } = layoutBoard(board);
  const [a, b] = Object.values(parts);
  expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
  expect(Object.keys(wires)).toHaveLength(1);
});

describe("the database of a whole repository", () => {
  const names = ["runs", "run_steps", "slack_forms", "slack_posts", "goals", "goal_notes"];
  const alone = ["alpha", "beta", "gamma", "delta", "epsilon", "zeta", "eta", "theta"];
  const large = tablesIn([
    [...names, ...alone].map((name) => `create table public.${name} (id int primary key);`).join("\n"),
    "create table public.people (id int primary key, goal int references public.goals(id));",
  ]);
  it("shows every table at once when there are few", () => {
    const map = mapTables(tables, { ...about, whole: true });
    expect(map.board.parts).toHaveLength(4);
    expect(map.all).toBeUndefined();
  });
  it("shows the main ones first when there are many, and can show all, grouped by name and links", () => {
    const map = mapTables(large, { ...about, whole: true });
    expect(map.board).toMatchObject({
      total: 15,
      name: "Database",
      summary: "Keeps every run.",
    });
    expect(map.board.facts).toContainEqual({ label: "Tables", value: "15" });
    const every = map.all!();
    const lists = every.groups.map((g) => [
      g.label,
      every.parts.flatMap((p) => (p.group === g.id ? p.name : [])).join(" "),
    ]);
    expect(lists).toEqual([
      ["Runs", "runs run_steps"],
      ["Slack", "slack_forms slack_posts"],
      ["Goals", "goals goal_notes people"],
      ["Other", alone.join(" ")],
    ]);
    const { groups, parts, wires } = layoutBoard(every);
    expect(wires).toEqual({});
    for (const { id, group } of every.parts) {
      const [inner, box] = [parts[id], groups[group]];
      expect(inner.y >= box.y && inner.y + inner.h <= box.y + box.h, id).toBe(true);
    }
  });
});

it("shows the most used tables of a part first when it uses many, and can show the rest", () => {
  const many = tablesIn([Array.from({ length: 20 }, (_, i) => `create table t${i} (id int);`).join("\n")]);
  const uses = new Map(many.toReversed().map((table) => [table.name, ""]));
  const map = mapTables([...many, ...tables], { ...about, uses });
  expect(map.board.parts.map((p) => p.name)).toHaveLength(14);
  expect(map.board.parts[0].name).toBe("t19");
  expect(map.board.total).toBe(20);
  expect(map.board.facts).toContainEqual({ label: "Tables", value: "20 of 24" });
  expect(map.used.tables).toHaveLength(14);
  expect(map.all!().parts).toHaveLength(20);
});
