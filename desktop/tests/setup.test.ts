import { expect, it } from "vitest";
import { whyNot } from "../helper/claude/setup";

it("says why signing in failed, if Claude Code gave a reason", () => {
  expect(whyNot("A warning\nCouldn't log in: no connection\n")).toBe(
    "Sign-in did not finish. Claude Code says: Couldn't log in: no connection",
  );
  expect(whyNot("")).toBe("Sign-in did not finish. Try again.");
});
