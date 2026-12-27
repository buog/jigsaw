import { expect, it } from "vitest";
import type { Part } from "@shared/board";
import { brandOf, findBrands } from "@/features/brands/find-brands";
import { board } from "./fixtures";

const part = (kind: Part["kind"], name: string, basics: Record<string, string> = {}): Part => ({
  ...board.parts[0]!,
  kind,
  name,
  basics: Object.entries(basics).map(([label, value]) => ({
    label,
    value,
    proof: { file: "a", quote: "a", line: 1 },
  })),
});
const named = (text: string) => findBrands(text).map(({ brand }) => brand);

it("gives a part the logo of the product it is", () => {
  expect(brandOf(part("external", "GitHub"))).toBe("github");
  expect(brandOf(part("external", "OpenAI API"))).toBe("openai");
  expect(brandOf(part("store", "Database", { Type: "Postgres 17 on Supabase" }))).toBe("postgres");
  expect(brandOf(part("model", "AI models", { Models: "Claude Opus, Claude Sonnet" }))).toBe("claude");
});
it("keeps the plain icon for the repository's own code, and where there is a choice", () => {
  expect(brandOf(part("module", "GitHub events"))).toBeUndefined();
  expect(brandOf(part("service", "Slack notices"))).toBeUndefined();
  expect(brandOf(part("app", "Dashboard", { Framework: "Next.js 16" }))).toBeUndefined();
  expect(brandOf(part("external", "Claude Code or Cursor"))).toBeUndefined();
  expect(brandOf(part("store", "Files", { Type: "Folder on disk, or an S3 bucket" }))).toBeUndefined();
  expect(brandOf(part("model", "AI models", { Models: "Claude Opus, GPT-6.3 Astra" }))).toBeUndefined();
});
it("finds every product in a list", () => {
  expect(named("Google, Okta, Microsoft or OpenID Connect")).toEqual(["google", "okta", "microsoft"]);
  expect(named("Pi 1.12.0, Claude Opus 5.6")).toEqual(["claude"]);
  expect(named("Folder on disk, or an S3 bucket")).toEqual(["s3"]);
  expect(named("Go 1.25, React 19 and Bun")).toEqual(["go", "react", "bun"]);
});
it("does not take plain words for products", () => {
  expect(named("Go to checkout")).toEqual([]);
  expect(named("Express delivery, Linear layout")).toEqual([]);
  expect(named("Clerk at the desk")).toEqual([]);
  expect(named("Reactor, Postgresify")).toEqual([]);
});
