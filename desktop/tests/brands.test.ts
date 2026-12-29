import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { Part } from "@shared/board";
import { brandOf, findBrands } from "@/features/brands/find-brands";
import { toTags } from "@/features/brands/tags";
import { readable } from "@/features/brands/readable";
import { BrandLogo } from "@/features/brands/BrandLogo";
import { LOGOS, type Brand } from "@/features/brands/logos";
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
  expect(named("AWS Lambda, Amazon SQS and AWS Fargate")).toEqual(["lambda", "sqs", "aws"]);
  expect(named("Go 1.25, React 19 and Bun")).toEqual(["go", "react", "bun"]);
});
it("does not take plain words for products", () => {
  expect(named("Go to checkout")).toEqual([]);
  expect(named("Express delivery, Linear layout")).toEqual([]);
  expect(named("Clerk at the desk")).toEqual([]);
  expect(named("API Gateway, Lambda calculus")).toEqual([]);
  expect(named("Reactor, Postgresify")).toEqual([]);
});
it("uses a logo's own colour only where it can be seen", () => {
  expect(readable("D97757", "dark")).toBe("#D97757");
  // React's light blue was drawn black on white.
  expect(readable("61DAFB", "light")).toBe("#61DAFB");
  expect(readable("61DAFB", "dark")).toBe("#61DAFB");
  expect(readable("181717", "dark")).toBe("var(--foreground)");
  expect(readable("181717", "light")).toBe("#181717");
  expect(readable("FFE01B", "light")).toBe("var(--foreground)");
});
const tags = (value: string) => toTags(value).map(({ text }) => text);

it("splits a list into tags", () => {
  expect(tags("eve 1.23.0, Claude Opus 5.6")).toEqual(["eve 1.23.0", "Claude Opus 5.6"]);
  expect(tags("Folder on disk, or an S3 bucket")).toEqual(["Folder on disk", "S3 bucket"]);
  expect(tags("Google, Okta, Microsoft or OpenID Connect")).toHaveLength(4);
  expect(toTags("Docker or Kubernetes").map(({ brand }) => brand)).toEqual(["docker", "kubernetes"]);
});
it("keeps what reads as a sentence in one tag", () => {
  for (const text of [
    "Container with 4 vCPUs and 12 GiB",
    "Bun, built into one program",
    "Medium, low for the inside of a part",
    "Every minute, and when needed",
  ])
    expect(tags(text)).toEqual([text]);
});
it("draws one-colour logos in their colour, and others with names of their own", () => {
  const html = (brand: Brand) => renderToStaticMarkup(createElement(BrandLogo, { brand }));
  expect(html("react")).toContain("--on-light");
  expect(html("python")).toMatch(/viewBox="0 0 \d+ \d+"/);
  for (const [brand, logo] of Object.entries(LOGOS)) {
    expect(html(brand as Brand), brand).not.toMatch(/ID-|undefined/);
    if ("box" in logo) expect(logo.svg, brand).not.toMatch(/script|https?:|\son\w+=/);
  }
});
