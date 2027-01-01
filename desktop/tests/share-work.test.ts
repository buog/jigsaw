import { describe, expect, it, vi } from "vitest";
import { shareWork } from "../helper/drawing/share-work";

describe("shared work", () => {
  it("is done once for all who ask meanwhile, and again after that", async () => {
    const work = vi.fn(async (board: string, sha: string) => `${board} ${sha}`);
    const ask = shareWork(work);
    expect(await Promise.all([ask("shop", "1"), ask("shop", "1"), ask("shop", "2")])).toEqual([
      "shop 1",
      "shop 1",
      "shop 2",
    ]);
    expect(work).toHaveBeenCalledTimes(2);
    await ask("shop", "1");
    expect(work).toHaveBeenCalledTimes(3);
  });

  it("can be tried again after it failed", async () => {
    const work = vi.fn().mockRejectedValueOnce(new Error("no")).mockResolvedValue("yes");
    const ask = shareWork(work);
    await expect(ask("shop", "1")).rejects.toThrow("no");
    expect(await ask("shop", "1")).toBe("yes");
  });
});
