import { describe, expect, it } from "vitest";
import { DEFAULT_WIDTH, fitWidth, NARROWEST, parseWidth } from "@/lib/panel-width";

describe("panel width", () => {
  it("stays readable and leaves room for the board", () => {
    expect(fitWidth(500, 1480)).toBe(500);
    expect(fitWidth(10, 1480)).toBe(NARROWEST);
    expect(fitWidth(5000, 1480)).toBe(1160);
    expect(fitWidth(5000, 400)).toBe(NARROWEST);
  });

  it("falls back to the default when nothing usable is saved", () => {
    expect(parseWidth(null)).toBe(DEFAULT_WIDTH);
    expect(parseWidth("oops")).toBe(DEFAULT_WIDTH);
    expect(parseWidth("420")).toBe(420);
  });
});
