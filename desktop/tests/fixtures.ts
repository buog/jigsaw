import type { Board, Part, Wire } from "@shared/board";

const proof = { file: "src/main.ts", quote: "start()", line: 1 };
const part = (id: string, group: string, kind: Part["kind"] = "service"): Part => ({
  id,
  group,
  kind,
  name: id,
  short: "Does its job",
  ...(kind === "store" ? { basics: [{ label: "Type", value: "Postgres", proof }] } : {}),
  what: `${id} does its job.`,
  rows: [],
  proof: [proof],
});
const wire = (id: string, from: string, to: string): Wire => ({ id, from, to, label: id, proof });

export const board: Board = {
  repo: "acme/shop",
  sha: "abc",
  madeAt: "2026-01-01T00:00:00Z",
  dropped: 0,
  name: "Shop",
  summary: "People buy things here.",
  questions: [],
  groups: [
    { id: "front", label: "Front", what: "Where people shop." },
    { id: "back", label: "Back", what: "Handles each order after it is placed." },
    { id: "data", label: "Data", what: "Keeps what must not get lost." },
  ],
  parts: [
    part("buyer", "front", "person"),
    part("web", "front"),
    part("api", "back"),
    part("jobs", "back"),
    part("mail", "back"),
    part("db", "data", "store"),
    part("cache", "data"),
  ],
  wires: [
    wire("visit", "buyer", "web"),
    wire("order", "web", "api"),
    wire("save", "api", "db"),
    wire("read", "api", "cache"),
    wire("queue", "api", "jobs"),
    wire("send", "jobs", "mail"),
    wire("scan", "jobs", "db"),
  ],
  flows: [
    {
      id: "buy",
      title: "Buy",
      steps: [
        {
          title: "Order",
          text: "An order arrives",
          focus: ["web", "api"],
          proof,
          moves: [{ wire: "order", label: "POST /orders" }],
          lines: [{ part: "api", text: "checking", after: 1 }],
        },
        {
          title: "Save",
          text: "It is saved",
          focus: ["api", "db"],
          proof,
          moves: [{ wire: "save", label: "row", back: true }],
          lines: [],
        },
      ],
    },
  ],
};
