import { expect, it, vi } from "vitest";
import { pathTo } from "@/features/navigation/path";

it("names every part gone into, without groups, and each goes back to its board", () => {
  const goToLevel = vi.fn();
  const path = pathTo(["shop", "API", "Tables"], goToLevel);
  expect(path.map((crumb) => crumb.label)).toEqual(["shop", "API", "Tables"]);
  path.forEach((crumb) => crumb.onSelect());
  expect(goToLevel.mock.calls).toEqual([[1], [2], [3]]);
});
