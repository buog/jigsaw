import { describe, expect, it } from "vitest";
import {
  canGoDeeper,
  folderId,
  insideId,
  isBoardId,
  isFolder,
  parentOf,
  parseRepo,
  projectName,
  repoOf,
  rootId,
} from "@shared/board-id";

describe("parseRepo", () => {
  it.each([
    "Acme/Shop",
    "github.com/acme/shop",
    "https://github.com/acme/shop.git",
    "git@github.com:acme/shop.git",
    "https://github.com/acme/shop/tree/main?x=1",
  ])("reads %s", (input) => expect(parseRepo(input)).toBe("acme--shop"));
  it.each(["", "shop", "acme/..", "--upload-pack/x", "https://evil.com/acme/shop", "acme/sh op"])(
    "refuses %j",
    (input) => expect(parseRepo(input)).toBeNull(),
  );
});

it("names insides of parts, however deep", () => {
  const id = insideId(insideId("acme--shop", "api"), "routes");
  expect(id).toBe("acme--shop~api~routes");
  expect(parentOf(id)).toEqual({ board: "acme--shop~api", part: "routes" });
  expect(parentOf("acme--shop")).toBeNull();
  expect(rootId(id)).toBe("acme--shop");
  expect(repoOf(id)).toBe("acme/shop");
});

it("refuses ids that could leave the boards folder", () => {
  for (const id of ["../secrets", "acme--..", "acme--shop/../x", "acme--shop~../x"])
    expect(isBoardId(id)).toBe(false);
});
it("goes several levels deep, but not without end", () => {
  expect(canGoDeeper("acme--shop")).toBe(true);
  expect(canGoDeeper("acme--shop~api")).toBe(true);
  expect(canGoDeeper("acme--shop~api~routes~check")).toBe(true);
  expect(canGoDeeper(`acme--shop${"~a".repeat(7)}`)).toBe(false);
});

it("names folders on this computer apart from GitHub repositories", () => {
  const id = folderId("My Shop (new)", "0123456789abcdef");
  expect(id).toBe("_folder--my-shop-new-01234567");
  expect(isBoardId(insideId(id, "api"))).toBe(true);
  expect(isFolder(insideId(id, "api"))).toBe(true);
  expect(projectName(insideId(id, "api"))).toBe("my-shop-new");
  expect(repoOf(id)).toBe("my-shop-new");
  expect(isBoardId(folderId("日本語", "0123456789"))).toBe(true);
  expect(isBoardId(folderId("..", "0123456789"))).toBe(true);
  expect(parseRepo("_folder/shop")).toBeNull();
  expect(isFolder("folder--shop")).toBe(false);
  expect(projectName("acme--shop~api")).toBe("shop");
});
