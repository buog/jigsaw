import { expect, it } from "vitest";
import { webPage } from "../helper/storage/editor";

it("opens pages on the web, and nothing that could start a program", () => {
  expect(webPage("https://git-scm.com/docs")).toBe("https://git-scm.com/docs");
  for (const url of ["file:///Applications/Mail.app", "vscode://file/x", "-a Calculator", "javascript:1"])
    expect(() => webPage(url)).toThrow("cannot be opened");
});
